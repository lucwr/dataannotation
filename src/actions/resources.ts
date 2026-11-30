"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { requireAdmin } from "@/lib/auth";
import { RESOURCE_KIND_LABELS, type ResourceKind } from "@/lib/constants";
import { db } from "@/lib/db";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { STARTER_RESOURCES } from "@/lib/starter-resources";
import { resourceSchema } from "@/lib/validation";

export async function saveResource(_prev: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = resourceSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...data } = parsed.data;

  if (data.kind === "LINK" && !data.url) return { fieldErrors: { url: "A link needs a URL" } };
  if (data.kind !== "LINK" && !data.body.trim()) return { fieldErrors: { body: "Write some content" } };

  const kindLabel = RESOURCE_KIND_LABELS[data.kind as ResourceKind].toLowerCase();
  if (id) {
    const existing = await db.resource.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return { error: "Resource not found." };
    await db.resource.update({ where: { id }, data });
    await audit({ actorId: admin.id, action: "resource.updated", entityType: "RESOURCE", entityId: id, summary: `Updated ${kindLabel} "${data.title}"` });
    refresh();
    return { ok: true, message: "Resource updated." };
  }

  const created = await db.resource.create({ data: { ...data, authorId: admin.id } });
  await audit({ actorId: admin.id, action: "resource.created", entityType: "RESOURCE", entityId: created.id, summary: `Added ${kindLabel} "${data.title}"` });
  refresh();
  return { ok: true, message: "Resource added." };
}

export async function deleteResource(id: string): Promise<FormState> {
  const admin = await requireAdmin();
  const existing = await db.resource.findUnique({ where: { id }, select: { title: true } });
  if (!existing) return { error: "Resource not found." };
  await db.resource.delete({ where: { id } });
  await audit({ actorId: admin.id, action: "resource.deleted", entityType: "RESOURCE", entityId: id, summary: `Deleted "${existing.title}"` });
  redirect("/resources");
}

/** Adds the starter guides, checklists and prompt templates (only into an empty library). */
export async function addStarterResources(): Promise<FormState> {
  const admin = await requireAdmin();
  if ((await db.resource.count()) > 0) return { error: "The library already has content." };
  await db.resource.createMany({
    data: STARTER_RESOURCES.map((r) => ({ ...r, url: r.url ?? null, pinned: r.pinned ?? false, authorId: admin.id })),
  });
  await audit({
    actorId: admin.id,
    action: "resource.starter_added",
    entityType: "RESOURCE",
    summary: `Added ${STARTER_RESOURCES.length} starter resources`,
  });
  refresh();
  return { ok: true, message: "Starter resources added." };
}
