"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { ROLE_LABELS, statusLabel, type Role } from "@/lib/constants";
import { db } from "@/lib/db";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { hashPassword } from "@/lib/password";
import { deleteReceipts } from "@/lib/storage";
import {
  memberCreateSchema,
  memberUpdateSchema,
  passwordResetSchema,
  statusChangeSchema,
} from "@/lib/validation";

async function emailTaken(email: string, exceptId?: string) {
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  return existing !== null && existing.id !== exceptId;
}

export async function createMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = memberCreateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { password, status, ...data } = parsed.data;

  if (await emailTaken(data.email)) {
    return { fieldErrors: { email: "Another member already uses this email" } };
  }

  const member = await db.user.create({
    data: {
      ...data,
      status,
      passwordHash: await hashPassword(password),
      statusChanges: { create: { toStatus: status, note: "Member added", changedById: admin.id } },
    },
  });
  await audit({
    actorId: admin.id,
    action: "member.created",
    entityType: "MEMBER",
    entityId: member.id,
    summary: `Added ${ROLE_LABELS[data.role].toLowerCase()} ${data.name} (${statusLabel(status)})`,
  });
  refresh();
  return { ok: true, message: `${data.name} was added.` };
}

export async function updateMember(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = memberUpdateSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...data } = parsed.data;

  if (id === admin.id && (data.role !== "ADMIN" || !data.canLogin)) {
    return { error: "You can't remove your own admin role or disable your own sign-in." };
  }
  if (await emailTaken(data.email, id)) {
    return { fieldErrors: { email: "Another member already uses this email" } };
  }
  const before = await db.user.findUnique({ where: { id }, select: { role: true, canLogin: true } });
  if (!before) return { error: "Member not found." };

  await db.$transaction([
    db.user.update({ where: { id }, data }),
    // Disabling sign-in ends existing sessions immediately (role changes apply on the next request).
    ...(data.canLogin ? [] : [db.session.deleteMany({ where: { userId: id } })]),
  ]);

  const changes = [
    before.role !== data.role ? `role → ${ROLE_LABELS[data.role as Role]}` : null,
    before.canLogin !== data.canLogin ? (data.canLogin ? "sign-in enabled" : "sign-in disabled") : null,
  ].filter(Boolean);
  await audit({
    actorId: admin.id,
    action: "member.updated",
    entityType: "MEMBER",
    entityId: id,
    summary: `Updated ${data.name}'s profile${changes.length ? ` (${changes.join(", ")})` : ""}`,
  });
  refresh();
  return { ok: true, message: "Member updated." };
}

export async function changeMemberStatus(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = statusChangeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { id, status, note } = parsed.data;

  const member = await db.user.findUnique({ where: { id }, select: { status: true, name: true } });
  if (!member) return { error: "Member not found." };
  if (member.status === status && !note) {
    return { fieldErrors: { status: "Pick a different status or add a note" } };
  }

  await db.$transaction([
    db.user.update({ where: { id }, data: { status } }),
    db.statusChange.create({
      data: { userId: id, fromStatus: member.status, toStatus: status, note, changedById: admin.id },
    }),
  ]);
  await audit({
    actorId: admin.id,
    action: "member.status_changed",
    entityType: "MEMBER",
    entityId: id,
    summary: `${member.name}: ${statusLabel(member.status)} → ${statusLabel(status)}${note ? ` — ${note}` : ""}`,
  });
  refresh();
  return { ok: true, message: "Status updated." };
}

export async function resetMemberPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = passwordResetSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { id, password } = parsed.data;
  if (id === admin.id) {
    return { error: "Change your own password from the Account page." };
  }
  const member = await db.user.findUnique({ where: { id }, select: { name: true } });
  if (!member) return { error: "Member not found." };

  const passwordHash = await hashPassword(password);
  await db.$transaction([
    db.user.update({ where: { id }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId: id } }),
  ]);
  await audit({
    actorId: admin.id,
    action: "member.password_reset",
    entityType: "ACCOUNT",
    entityId: id,
    summary: `Reset ${member.name}'s password and signed them out`,
  });
  return { ok: true, message: "Password reset. Share the new password with the member privately." };
}

/** Permanently deletes a member together with their laptops, transactions, receipts and assessments. */
export async function deleteMember(id: string): Promise<FormState> {
  const admin = await requireAdmin();
  if (id === admin.id) return { error: "You can't delete your own account." };
  const member = await db.user.findUnique({ where: { id }, select: { name: true, email: true } });
  if (!member) return { error: "Member not found." };

  const files = await db.attachment.findMany({
    where: { transaction: { userId: id } },
    select: { storageKey: true },
  });
  await db.user.delete({ where: { id } });
  await deleteReceipts(files.map((f) => f.storageKey));
  await audit({
    actorId: admin.id,
    action: "member.deleted",
    entityType: "MEMBER",
    entityId: id,
    summary: `Deleted member ${member.name} (${member.email}) and all their records`,
  });
  redirect("/members");
}
