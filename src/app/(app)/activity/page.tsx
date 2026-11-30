import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { HistoryIcon } from "lucide-react";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/page";
import { ParamSelect } from "@/components/param-select";
import { SoftBadge } from "@/components/status-badge";
import type { Prisma } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import { AUDIT_ENTITY_LABELS, AUDIT_ENTITY_TYPES, type AuditEntityType } from "@/lib/constants";
import { formatDay, formatTime } from "@/lib/dates";
import { db } from "@/lib/db";
import { getMemberOptions } from "@/lib/queries";

export const metadata: Metadata = { title: "Activity" };

const LIMIT = 300;

export default function ActivityPage({ searchParams }: PageProps<"/activity">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Activity" description="Who changed what, newest first. Only admins can see this page." />
      <Suspense fallback={<PageSkeleton />}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Activity({ searchParams }: Pick<PageProps<"/activity">, "searchParams">) {
  const me = await requireUser();
  if (me.role !== "ADMIN") redirect("/");
  const sp = await searchParams;
  const entity = AUDIT_ENTITY_TYPES.includes(sp.area as AuditEntityType) ? (sp.area as AuditEntityType) : undefined;
  const actor = typeof sp.by === "string" ? sp.by : undefined;
  const current: Record<string, string> = {};
  if (entity) current.area = entity;
  if (actor) current.by = actor;

  const where: Prisma.AuditLogWhereInput = { ...(entity ? { entityType: entity } : {}), ...(actor ? { actorId: actor } : {}) };
  const [entries, total, memberOptions] = await Promise.all([
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: LIMIT,
      include: { actor: { select: { name: true } } },
    }),
    db.auditLog.count({ where }),
    getMemberOptions(),
  ]);

  // Group by calendar day (server time zone).
  const days: { day: string; items: typeof entries }[] = [];
  for (const e of entries) {
    const day = formatDay(e.createdAt);
    const last = days[days.length - 1];
    if (last?.day === day) last.items.push(e);
    else days.push({ day, items: [e] });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <ParamSelect
          param="area"
          label="Area"
          value={entity ?? "all"}
          options={[{ value: "all", label: "All areas" }, ...AUDIT_ENTITY_TYPES.map((t) => ({ value: t, label: AUDIT_ENTITY_LABELS[t] }))]}
          current={current}
        />
        <ParamSelect
          param="by"
          label="Person"
          value={actor ?? "all"}
          options={[{ value: "all", label: "Everyone" }, ...memberOptions]}
          current={current}
        />
      </div>

      {entries.length === 0 ? (
        <EmptyState icon={<HistoryIcon />} title="No activity recorded yet" description="Changes made from now on will show up here." />
      ) : (
        <div className="space-y-6">
          {days.map(({ day, items }) => (
            <section key={day}>
              <h2 className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">{day}</h2>
              <ol className="divide-y rounded-xl border bg-card">
                {items.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-2.5 text-sm">
                    <span className="w-16 shrink-0 pt-px text-xs text-muted-foreground tabular-nums">{formatTime(e.createdAt)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="font-medium">{e.actor?.name ?? "System"}</span>
                      <span className="text-muted-foreground"> · </span>
                      {e.summary}
                    </span>
                    <SoftBadge className="shrink-0">{AUDIT_ENTITY_LABELS[e.entityType as AuditEntityType] ?? e.entityType}</SoftBadge>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {total > entries.length ? (
            <p className="text-center text-xs text-muted-foreground">
              Showing the latest {entries.length} of {total}. Use the filters to narrow it down.
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
