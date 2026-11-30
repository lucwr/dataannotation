"use server";

import { refresh } from "next/cache";
import { audit } from "@/lib/audit";
import { canAccessMember, requireUser } from "@/lib/auth";
import { categoryLabel } from "@/lib/constants";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { formatUSD } from "@/lib/money";
import { deleteReceipts, saveReceipt, type StoredFile } from "@/lib/storage";
import { transactionSchema } from "@/lib/validation";

export async function saveTransaction(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = transactionSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { id, userId: requestedUserId, amount, laptopId, ...rest } = parsed.data;

  // Members can only record their own transactions; admins choose the member.
  const userId = me.role === "ADMIN" ? requestedUserId : me.id;
  if (!userId) return { fieldErrors: { userId: "Pick a member" } };
  const member = await db.user.findUnique({ where: { id: userId }, select: { id: true, name: true } });
  if (!member) return { fieldErrors: { userId: "Member not found" } };

  if (laptopId) {
    const laptop = await db.laptop.findUnique({ where: { id: laptopId }, select: { userId: true } });
    if (!laptop || laptop.userId !== userId) {
      return { fieldErrors: { laptopId: "This laptop belongs to a different member" } };
    }
  }

  if (id) {
    const existing = await db.transaction.findUnique({ where: { id }, select: { userId: true } });
    if (!existing || !canAccessMember(me, existing.userId)) return { error: "Transaction not found." };
  }

  // Optional receipt: validate and store before touching the database.
  let stored: StoredFile | null = null;
  const file = formData.get("receipt");
  if (file instanceof File && file.size > 0) {
    const result = await saveReceipt(file);
    if (!result.ok) return { fieldErrors: { receipt: result.error } };
    stored = result.file;
  }

  const data = { ...rest, userId, laptopId, amountCents: amount };
  const attachment = stored ? { create: { ...stored, uploadedById: me.id } } : undefined;
  const label = `${categoryLabel(rest.category)} ${formatUSD(amount)} on ${formatDate(rest.occurredAt)} for ${member.name}`;

  try {
    if (id) {
      await db.transaction.update({ where: { id }, data: { ...data, attachments: attachment } });
      await audit({ actorId: me.id, action: "transaction.updated", entityType: "TRANSACTION", entityId: id, summary: `Updated ${label}` });
    } else {
      const tx = await db.transaction.create({ data: { ...data, createdById: me.id, attachments: attachment } });
      await audit({ actorId: me.id, action: "transaction.created", entityType: "TRANSACTION", entityId: tx.id, summary: `Added ${label}` });
    }
  } catch (error) {
    if (stored) await deleteReceipts([stored.storageKey]);
    throw error;
  }

  refresh();
  return { ok: true, message: id ? "Transaction updated." : "Transaction added." };
}

export async function deleteTransaction(id: string): Promise<FormState> {
  const me = await requireUser();
  const tx = await db.transaction.findUnique({
    where: { id },
    include: { attachments: { select: { storageKey: true } }, user: { select: { name: true } } },
  });
  if (!tx || !canAccessMember(me, tx.userId)) return { error: "Transaction not found." };
  await db.transaction.delete({ where: { id } });
  await deleteReceipts(tx.attachments.map((a) => a.storageKey));
  await audit({
    actorId: me.id,
    action: "transaction.deleted",
    entityType: "TRANSACTION",
    entityId: id,
    summary: `Deleted ${categoryLabel(tx.category)} ${formatUSD(tx.amountCents)} on ${formatDate(tx.occurredAt)} for ${tx.user.name}`,
  });
  refresh();
  return { ok: true, message: "Transaction deleted." };
}

export async function deleteAttachment(id: string): Promise<FormState> {
  const me = await requireUser();
  const attachment = await db.attachment.findUnique({
    where: { id },
    include: { transaction: { select: { id: true, userId: true } } },
  });
  if (!attachment || !canAccessMember(me, attachment.transaction.userId)) return { error: "Receipt not found." };
  await db.attachment.delete({ where: { id } });
  await deleteReceipts([attachment.storageKey]);
  await audit({
    actorId: me.id,
    action: "receipt.deleted",
    entityType: "TRANSACTION",
    entityId: attachment.transaction.id,
    summary: `Removed receipt "${attachment.fileName}"`,
  });
  refresh();
  return { ok: true, message: "Receipt removed." };
}
