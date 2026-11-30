"use server";

import { refresh } from "next/cache";
import { audit } from "@/lib/audit";
import { canAccessMember, requireUser } from "@/lib/auth";
import { ASSESSMENT_RESULT_META, type AssessmentResult } from "@/lib/constants";
import { db } from "@/lib/db";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { assessmentSchema } from "@/lib/validation";

export async function saveAssessment(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = assessmentSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { id, userId: requestedUserId, ...data } = parsed.data;

  // Members record their own attempts; admins choose the member.
  const userId = me.role === "ADMIN" ? requestedUserId : me.id;
  if (!userId) return { fieldErrors: { userId: "Pick a member" } };
  const member = await db.user.findUnique({ where: { id: userId }, select: { name: true } });
  if (!member) return { fieldErrors: { userId: "Member not found" } };

  // A pending result has no result date.
  const record = { ...data, userId, resultAt: data.result === "PENDING" ? null : data.resultAt };
  const resultLabel = ASSESSMENT_RESULT_META[data.result as AssessmentResult].label.toLowerCase();

  if (id) {
    const existing = await db.assessment.findUnique({ where: { id }, select: { userId: true, result: true } });
    if (!existing || !canAccessMember(me, existing.userId)) return { error: "Assessment not found." };
    await db.assessment.update({ where: { id }, data: record });
    await audit({
      actorId: me.id,
      action: "assessment.updated",
      entityType: "ASSESSMENT",
      entityId: id,
      summary: `Updated ${member.name}'s "${data.title}"${existing.result !== data.result ? ` → ${resultLabel}` : ""}`,
    });
    refresh();
    return { ok: true, message: "Assessment updated." };
  }

  const created = await db.assessment.create({ data: { ...record, createdById: me.id } });
  await audit({
    actorId: me.id,
    action: "assessment.created",
    entityType: "ASSESSMENT",
    entityId: created.id,
    summary: `Recorded ${member.name}'s "${data.title}" (${resultLabel})`,
  });
  refresh();
  return { ok: true, message: "Assessment saved." };
}

export async function deleteAssessment(id: string): Promise<FormState> {
  const me = await requireUser();
  const existing = await db.assessment.findUnique({ where: { id }, include: { user: { select: { name: true } } } });
  if (!existing || !canAccessMember(me, existing.userId)) return { error: "Assessment not found." };
  await db.assessment.delete({ where: { id } });
  await audit({
    actorId: me.id,
    action: "assessment.deleted",
    entityType: "ASSESSMENT",
    entityId: id,
    summary: `Deleted ${existing.user.name}'s "${existing.title}"`,
  });
  refresh();
  return { ok: true, message: "Assessment deleted." };
}
