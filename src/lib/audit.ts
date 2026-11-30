import "server-only";
import { db } from "@/lib/db";
import type { AuditEntityType } from "@/lib/constants";

/**
 * Records who changed what. Never throws: a failed audit write must not break the
 * action the user just completed, so errors are only logged.
 */
export async function audit(entry: {
  actorId: string | null;
  action: string;
  entityType: AuditEntityType;
  entityId?: string | null;
  summary: string;
}) {
  try {
    await db.auditLog.create({
      data: {
        actorId: entry.actorId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId ?? null,
        summary: entry.summary.slice(0, 500),
      },
    });
  } catch (error) {
    console.error("[audit] failed to record", entry.action, error);
  }
}
