import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DownloadIcon, PlusIcon, UsersIcon } from "lucide-react";
import { MemberFormDialog } from "@/components/member-dialogs";
import { EmptyState, PageHeader, PageSkeleton, TableCard } from "@/components/page";
import { SoftBadge, StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/auth";
import { MEMBER_STATUSES, STATUS_META, type MemberStatus } from "@/lib/constants";
import { addMonths, formatDate, startOfMonth, toDateInput, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatUSD } from "@/lib/money";
import { getMemberTotals } from "@/lib/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Members" };

export default function MembersPage({ searchParams }: PageProps<"/members">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Members" description="Everyone on the team and where they are in the pipeline." />
      <Suspense fallback={<PageSkeleton />}>
        <Members searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Members({ searchParams }: Pick<PageProps<"/members">, "searchParams">) {
  const me = await requireUser();
  if (me.role !== "ADMIN") redirect(`/members/${me.id}`);

  const { status: rawStatus } = await searchParams;
  const status = MEMBER_STATUSES.includes(rawStatus as MemberStatus) ? (rawStatus as MemberStatus) : null;
  const now = today();
  const monthStart = startOfMonth(now);

  const [members, counts, monthTotals] = await Promise.all([
    db.user.findMany({
      where: status ? { status } : {},
      orderBy: { name: "asc" },
      include: { _count: { select: { laptops: { where: { status: "ACTIVE" } } } } },
    }),
    db.user.groupBy({ by: ["status"], _count: { _all: true } }),
    getMemberTotals(monthStart, addMonths(monthStart, 1)),
  ]);
  const countBy = new Map(counts.map((c) => [c.status, c._count._all]));
  const total = counts.reduce((s, c) => s + c._count._all, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1.5" aria-label="Filter by status">
          <FilterChip href="/members" active={!status} label="All" count={total} />
          {MEMBER_STATUSES.map((s) => (
            <FilterChip
              key={s}
              href={`/members?status=${s}`}
              active={status === s}
              label={STATUS_META[s].label}
              count={countBy.get(s) ?? 0}
            />
          ))}
        </nav>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href="/api/export/members" download>
              <DownloadIcon />
              Export CSV
            </a>
          </Button>
          <MemberFormDialog
            today={toDateInput(now)}
            trigger={
              <Button>
                <PlusIcon />
                Add member
              </Button>
            }
          />
        </div>
      </div>

      {members.length === 0 ? (
        <EmptyState
          icon={<UsersIcon />}
          title={status ? `No members with status “${STATUS_META[status].label}”` : "No members yet"}
          description="Add team members so they can sign in and track their own laptops and income."
        />
      ) : (
        <TableCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Member</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden md:table-cell">Country</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Active laptops</TableHead>
                <TableHead className="text-right">Income this month</TableHead>
                <TableHead className="hidden pr-4 lg:table-cell">Joined</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => (
                <TableRow key={m.id} className="relative">
                  <TableCell className="pl-4">
                    <Link href={`/members/${m.id}`} className="font-medium after:absolute after:inset-0 hover:underline">
                      {m.name}
                    </Link>
                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      {m.email}
                      {m.role === "ADMIN" ? <SoftBadge className="h-4 px-1.5 text-[10px]">Admin</SoftBadge> : null}
                      {!m.canLogin ? (
                        <SoftBadge tone="bad" className="h-4 px-1.5 text-[10px]">
                          Sign-in off
                        </SoftBadge>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={m.status} />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {m.country || <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{m._count.laptops}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatUSD(monthTotals.get(m.id)?.incomeCents ?? 0)}
                  </TableCell>
                  <TableCell className="hidden pr-4 text-muted-foreground lg:table-cell">
                    {formatDate(m.joinedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableCard>
      )}
    </div>
  );
}

function FilterChip({ href, active, label, count }: { href: string; active: boolean; label: string; count: number }) {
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
