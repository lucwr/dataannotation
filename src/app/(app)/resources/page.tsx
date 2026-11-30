import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLinkIcon, LibraryIcon, PinIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { addStarterResources } from "@/actions/resources";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/page";
import { ResourceDialog } from "@/components/resource-dialog";
import { SoftBadge } from "@/components/status-badge";
import { StarterButton } from "./starter-button";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { RESOURCE_KIND_LABELS, RESOURCE_KINDS, type ResourceKind } from "@/lib/constants";
import { formatDate } from "@/lib/dates";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Resources" };

export default function ResourcesPage({ searchParams }: PageProps<"/resources">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Resources" description="Team guides, checklists, prompt templates and useful links." />
      <Suspense fallback={<PageSkeleton />}>
        <Resources searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Resources({ searchParams }: Pick<PageProps<"/resources">, "searchParams">) {
  const me = await requireUser();
  const admin = me.role === "ADMIN";
  const { kind: rawKind } = await searchParams;
  const kind = RESOURCE_KINDS.includes(rawKind as ResourceKind) ? (rawKind as ResourceKind) : null;

  const [resources, counts] = await Promise.all([
    db.resource.findMany({
      where: kind ? { kind } : {},
      orderBy: [{ pinned: "desc" }, { updatedAt: "desc" }],
      select: { id: true, kind: true, title: true, summary: true, url: true, pinned: true, updatedAt: true },
    }),
    db.resource.groupBy({ by: ["kind"], _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);

  if (total === 0) {
    return (
      <EmptyState
        icon={<LibraryIcon />}
        title="The library is empty"
        description={
          admin
            ? "Add your own guides, or start with a few general ones: how the team uses this workspace, a quality checklist and prompt templates."
            : "An admin hasn't added any resources yet."
        }
        action={
          admin ? (
            <div className="flex flex-wrap justify-center gap-2">
              <StarterButton action={addStarterResources} />
              <ResourceDialog
                trigger={
                  <Button variant="outline">
                    <PlusIcon />
                    Add resource
                  </Button>
                }
              />
            </div>
          ) : null
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1.5" aria-label="Filter by type">
          <Chip href="/resources" active={!kind} label="All" count={total} />
          {RESOURCE_KINDS.map((k) => (
            <Chip
              key={k}
              href={`/resources?kind=${k}`}
              active={kind === k}
              label={`${RESOURCE_KIND_LABELS[k]}s`}
              count={counts.find((c) => c.kind === k)?._count._all ?? 0}
            />
          ))}
        </nav>
        {admin ? (
          <ResourceDialog
            trigger={
              <Button>
                <PlusIcon />
                Add resource
              </Button>
            }
          />
        ) : null}
      </div>

      {resources.length === 0 ? (
        <EmptyState icon={<LibraryIcon />} title="Nothing of this type yet" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {resources.map((r) => (
            <Link
              key={r.id}
              href={`/resources/${r.id}`}
              className="group flex flex-col rounded-xl border bg-card p-4 text-card-foreground transition-colors hover:border-foreground/25"
            >
              <div className="flex items-center gap-2">
                <SoftBadge>{RESOURCE_KIND_LABELS[r.kind as ResourceKind] ?? r.kind}</SoftBadge>
                {r.pinned ? (
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <PinIcon className="size-3" aria-hidden /> Pinned
                  </span>
                ) : null}
                {r.kind === "LINK" && r.url ? <ExternalLinkIcon className="ml-auto size-3.5 text-muted-foreground" aria-hidden /> : null}
              </div>
              <p className="mt-3 font-medium group-hover:underline">{r.title}</p>
              {r.summary ? <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{r.summary}</p> : null}
              <p className="mt-auto pt-3 text-xs text-muted-foreground">Updated {formatDate(r.updatedAt)}</p>
            </Link>
          ))}
        </div>
      )}
      {admin ? (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <SparklesIcon className="size-3.5" aria-hidden /> Keep project-specific rules in each project&apos;s own
          instructions; use this library for team know-how.
        </p>
      ) : null}
    </div>
  );
}

function Chip({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors hover:bg-muted",
        active && "border-foreground bg-foreground text-background hover:bg-foreground/90",
      )}
    >
      {label}
      <span className={cn("tabular-nums text-muted-foreground", active && "text-background/70")}>{count}</span>
    </Link>
  );
}
