"use server";

import { refresh } from "next/cache";
import { audit } from "@/lib/audit";
import { canAccessMember, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/dates";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { formatUSD } from "@/lib/money";
import { laptopPaymentSchema, laptopSchema } from "@/lib/validation";

export async function saveLaptop(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = laptopSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { id, userId: requestedUserId, monthlyCost, ...rest } = parsed.data;

  // Members can only manage their own laptops; admins choose the member.
  const userId = me.role === "ADMIN" ? requestedUserId : me.id;
  if (!userId) return { fieldErrors: { userId: "Pick a member" } };
  const member = await db.user.findUnique({ where: { id: userId }, select: { name: true } });
  if (!member) return { fieldErrors: { userId: "Member not found" } };

  const data = { ...rest, userId, monthlyCostCents: monthlyCost };
  const label = `"${rest.name}" (${formatUSD(monthlyCost)}/month) for ${member.name}`;

  if (id) {
    const existing = await db.laptop.findUnique({ where: { id }, select: { userId: true } });
    if (!existing || !canAccessMember(me, existing.userId)) return { error: "Laptop not found." };
    await db.laptop.update({ where: { id }, data });
    await audit({ actorId: me.id, action: "laptop.updated", entityType: "LAPTOP", entityId: id, summary: `Updated laptop ${label}` });
    refresh();
    return { ok: true, message: "Laptop updated." };
  }

  const laptop = await db.laptop.create({ data });
  await audit({ actorId: me.id, action: "laptop.created", entityType: "LAPTOP", entityId: laptop.id, summary: `Added laptop ${label}` });
  refresh();
  return { ok: true, message: "Laptop added." };
}

export async function deleteLaptop(id: string): Promise<FormState> {
  const me = await requireUser();
  const laptop = await db.laptop.findUnique({ where: { id }, include: { user: { select: { name: true } } } });
  if (!laptop || !canAccessMember(me, laptop.userId)) return { error: "Laptop not found." };
  // Rental payments stay in the ledger; their laptop link is cleared (onDelete: SetNull).
  await db.laptop.delete({ where: { id } });
  await audit({
    actorId: me.id,
    action: "laptop.deleted",
    entityType: "LAPTOP",
    entityId: id,
    summary: `Deleted laptop "${laptop.name}" of ${laptop.user.name}`,
  });
  refresh();
  return { ok: true, message: "Laptop deleted. Its payments remain in Transactions." };
}

/** Records one rental payment as an expense on the laptop owner's ledger. */
export async function recordLaptopPayment(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = laptopPaymentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { laptopId, amount, occurredAt, description } = parsed.data;

  const laptop = await db.laptop.findUnique({
    where: { id: laptopId },
    select: { userId: true, name: true, user: { select: { name: true } } },
  });
  if (!laptop || !canAccessMember(me, laptop.userId)) return { error: "Laptop not found." };

  const tx = await db.transaction.create({
    data: {
      type: "EXPENSE",
      category: "LAPTOP_RENTAL",
      amountCents: amount,
      occurredAt,
      description: description ?? `Rental payment: ${laptop.name}`,
      userId: laptop.userId,
      laptopId,
      createdById: me.id,
    },
  });
  await audit({
    actorId: me.id,
    action: "laptop.payment_recorded",
    entityType: "TRANSACTION",
    entityId: tx.id,
    summary: `Recorded rent ${formatUSD(amount)} for "${laptop.name}" (${laptop.user.name}) on ${formatDate(occurredAt)}`,
  });
  refresh();
  return { ok: true, message: "Payment recorded." };
}
