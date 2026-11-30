import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRightIcon, BellIcon, CalendarClockIcon } from "lucide-react";
import { CashflowChart } from "@/components/cashflow-chart";
import { Delta } from "@/components/delta";
import { PageHeader, PageSkeleton, StatCard } from "@/components/page";
import { RentBadge } from "@/components/rent-badge";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser, type CurrentUser } from "@/lib/auth";
import { categoryLabel, MEMBER_STATUSES, STATUS_META } from "@/lib/constants";
import { addMonths, formatDate, startOfMonth, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatSignedUSD, formatUSD } from "@/lib/money";
import { getMemberTotals, getMonthlyCashflow, getTotals, getUpcomingRentals } from "@/lib/queries";
import { DUE_SOON_DAYS } from "@/lib/rent";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Dashboard" description="Income, expenses and team progress at a glance." />
      <Suspense fallback={<PageSkeleton />}>
        <Dashboard />
      </Suspense>
    </div>
  );
}

async function Dashboard() {
  const user = await requireUser();
  const admin = user.role === "ADMIN";
  const scope = admin ? undefined : user.id;
  const now = today();
  const monthStart = startOfMonth(now);

  const [cashflow, totals, rentals, pendingAssessments] = await Promise.all([
    getMonthlyCashflow({ userId: scope, now }),
    getTotals(scope),
    getUpcomingRentals({ userId: scope, today: now }),
    db.assessment.count({ where: { result: "PENDING", ...(scope ? { userId: scope } : {}) } }),
  ]);
  const current = cashflow[cashflow.length - 1]!;
  const previous = cashflow[cashflow.length - 2]!;
  const rentPerMonth = rentals.reduce((sum, l) => sum + l.monthlyCostCents, 0);
  const overdue = rentals.filter((l) => l.rent.kind === "OVERDUE").length;
  const dueSoon = rentals.filter((l) => l.rent.kind === "DUE_SOON").length;

  return (
    <div className="space-y-6">
      <AttentionBanner overdue={overdue} dueSoon={dueSoon} pendingAssessments={pendingAssessments} admin={admin} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Income this month"
          value={formatUSD(current.incomeCents)}
          detail={<Delta cents={current.incomeCents - previous.incomeCents} versus={previous.label} />}
        />
        <StatCard
          label="Expenses this month"
          value={formatUSD(current.expenseCents)}
          detail={<Delta cents={current.expenseCents - previous.expenseCents} versus={previous.label} upIsGood={false} />}
        />
        <StatCard
          label="Net this month"
          value={formatSignedUSD(current.netCents)}
          detail={`All-time net ${formatSignedUSD(totals.netCents)}`}
        />
        <StatCard
          label="Active laptops"
          value={rentals.length}
          detail={rentals.length ? `${formatUSD(rentPerMonth)} / month in rent` : "No active rentals"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Income vs expenses</CardTitle>
            <CardDescription>
              {admin ? "Whole team" : "Your transactions"}, last 12 months
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CashflowChart data={cashflow} />
          </CardContent>
        </Card>

        {admin ? <PipelineCard /> : <RecentTransactionsCard user={user} />}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {admin ? <MembersThisMonthCard from={monthStart} to={addMonths(monthStart, 1)} /> : null}
        <UpcomingRentCard
          rentals={rentals}
          showMember={admin}
          className={admin ? undefined : "lg:col-span-3"}
        />
      </div>
    </div>
  );
}

async function PipelineCard() {
  const groups = await db.user.groupBy({ by: ["status"], _count: { _all: true } });
  const counts = new Map(groups.map((g) => [g.status, g._count._all]));
  const total = groups.reduce((s, g) => s + g._count._all, 0);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Team pipeline</CardTitle>
        <CardDescription>{total} people in total</CardDescription>
        <CardAction>
          <Button asChild variant="ghost" size="sm">
            <Link href="/members">
              Members <ArrowRightIcon />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-1">
        {MEMBER_STATUSES.map((status) => (
          <Link
            key={status}
            href={`/members?status=${status}`}
            className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted"
          >
            <span className="flex flex-col">
              <StatusBadge status={status} />
            </span>
            <span className="flex items-center gap-3">
              <span className="hidden text-xs text-muted-foreground xl:inline">{STATUS_META[status].description}</span>
              <span className="w-6 text-right text-sm font-medium tabular-nums">{counts.get(status) ?? 0}</span>
            </span>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}

async function MembersThisMonthCard({ from, to }: { from: Date; to: Date }) {
  const [members, totals] = await Promise.all([
    db.user.findMany({
      where: { status: { notIn: ["INACTIVE"] } },
      select: { id: true, name: true, status: true },
    }),
    getMemberTotals(from, to),
  ]);
  const rows = members
    .map((m) => ({ ...m, ...(totals.get(m.id) ?? { incomeCents: 0, expenseCents: 0 }) }))
    .filter((m) => m.incomeCents || m.expenseCents || m.status === "ACTIVE")
    .sort((a, b) => b.incomeCents - a.incomeCents || a.name.localeCompare(b.name))
    .slice(0, 8);

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>Members this month</CardTitle>
        <CardDescription>Active members and anyone with transactions, by income</CardDescription>
      </CardHeader>
      <CardContent className="px-0">
        {rows.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm text-muted-foreground">No activity this month yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Member</TableHead>
                <TableHead className="hidden sm:table-cell">Status</TableHead>
                <TableHead className="text-right">Income</TableHead>
                <TableHead className="hidden text-right sm:table-cell">Expenses</TableHead>
                <TableHead className="pr-4 text-right">Net</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {rows.map((m) => (
                <TableRow key={m.id}>
                  <TableCell className="pl-4 font-medium">
                    <Link href={`/members/${m.id}`} className="hover:underline">
                      {m.name}
                    </Link>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <StatusBadge status={m.status} />
                  </TableCell>
                  <TableCell className="text-right">{formatUSD(m.incomeCents)}</TableCell>
                  <TableCell className="hidden text-right sm:table-cell">{formatUSD(m.expenseCents)}</TableCell>
                  <TableCell className="pr-4 text-right font-medium">
                    {formatSignedUSD(m.incomeCents - m.expenseCents)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

async function RecentTransactionsCard({ user }: { user: CurrentUser }) {
  const recent = await db.transaction.findMany({
    where: { userId: user.id },
    orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
    take: 6,
  });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent transactions</CardTitle>
        <CardAction>
          <Button asChild variant="ghost" size="sm">
            <Link href="/transactions">
              All <ArrowRightIcon />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-1">
        {recent.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nothing yet. Add your DA payouts and costs on the Transactions page.
          </p>
        ) : (
          recent.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-medium">{t.description || categoryLabel(t.category)}</p>
                <p className="text-xs text-muted-foreground">
                  {formatDate(t.occurredAt)} · {categoryLabel(t.category)}
                </p>
              </div>
              <span className="shrink-0 font-medium tabular-nums">
                {formatSignedUSD(t.type === "INCOME" ? t.amountCents : -t.amountCents)}
              </span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}

function AttentionBanner({
  overdue,
  dueSoon,
  pendingAssessments,
  admin,
}: {
  overdue: number;
  dueSoon: number;
  pendingAssessments: number;
  admin: boolean;
}) {
  const items = [
    overdue ? { href: "/laptops", text: `${overdue} rent payment${overdue === 1 ? " is" : "s are"} overdue`, urgent: true } : null,
    dueSoon ? { href: "/laptops", text: `${dueSoon} rent payment${dueSoon === 1 ? " is" : "s are"} due within ${DUE_SOON_DAYS} days`, urgent: false } : null,
    pendingAssessments
      ? {
          href: "/assessments?result=PENDING",
          text: `${pendingAssessments} assessment${pendingAssessments === 1 ? "" : "s"} ${admin ? "waiting" : "of yours waiting"} for a result`,
          urgent: false,
        }
      : null,
  ].filter((x): x is { href: string; text: string; urgent: boolean } => x !== null);
  if (items.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border border-amber-500/30 bg-amber-500/8 px-4 py-3 text-sm">
      <span className="flex items-center gap-2 font-medium">
        <BellIcon className="size-4 text-amber-600 dark:text-amber-400" aria-hidden /> Needs attention
      </span>
      {items.map((item) => (
        <Link key={item.text} href={item.href} className={cn("hover:underline", item.urgent && "font-medium")}>
          {item.text}
        </Link>
      ))}
    </div>
  );
}

function UpcomingRentCard({
  rentals,
  showMember,
  className,
}: {
  rentals: Awaited<ReturnType<typeof getUpcomingRentals>>;
  showMember: boolean;
  className?: string;
}) {
  const shown = rentals.slice(0, 6);
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle>Upcoming rent</CardTitle>
        <CardDescription>Active laptops, most urgent first</CardDescription>
        <CardAction>
          <Button asChild variant="ghost" size="sm">
            <Link href="/laptops">
              Laptops <ArrowRightIcon />
            </Link>
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="grid gap-1">
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">No active laptop rentals.</p>
        ) : (
          shown.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
              <div className="flex min-w-0 items-center gap-2.5">
                <CalendarClockIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {l.name}
                    {showMember ? <span className="font-normal text-muted-foreground"> · {l.user.name}</span> : null}
                  </p>
                  <div className="mt-0.5">
                    {l.rent.kind === "NO_DAY" ? (
                      <span className="text-xs text-muted-foreground">No billing day set</span>
                    ) : (
                      <RentBadge rent={l.rent} />
                    )}
                  </div>
                </div>
              </div>
              <span className="shrink-0 tabular-nums">{formatUSD(l.monthlyCostCents)}</span>
            </div>
          ))
        )}
      </CardContent>
    </Card>
  );
}
