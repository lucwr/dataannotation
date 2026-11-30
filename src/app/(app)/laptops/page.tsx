import { Suspense } from "react";
import type { Metadata } from "next";
import { LaptopIcon, PlusIcon } from "lucide-react";
import { LaptopFormDialog } from "@/components/laptop-dialogs";
import { LaptopTable } from "@/components/laptop-table";
import { EmptyState, PageHeader, PageSkeleton, StatCard, TableCard } from "@/components/page";
import { ParamSelect } from "@/components/param-select";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { toDateInput, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatUSD } from "@/lib/money";
import { getMemberOptions, withRentStatus } from "@/lib/queries";
import { DUE_SOON_DAYS, needsAttention } from "@/lib/rent";

export const metadata: Metadata = { title: "Laptops" };

const STATUS_FILTERS = [
  { value: "ACTIVE", label: "Active" },
  { value: "ENDED", label: "Ended" },
  { value: "all", label: "All statuses" },
];

export default function LaptopsPage({ searchParams }: PageProps<"/laptops">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Laptops"
        description="Rented laptops, who uses them, and what they cost. Each member pays their own rental."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Laptops searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Laptops({ searchParams }: Pick<PageProps<"/laptops">, "searchParams">) {
  const me = await requireUser();
  const admin = me.role === "ADMIN";
  const sp = await searchParams;
  const status = sp.status === "ENDED" || sp.status === "all" ? sp.status : "ACTIVE";
  const memberFilter = admin && typeof sp.member === "string" ? sp.member : undefined;
  const current: Record<string, string> = {};
  if (status !== "ACTIVE") current.status = status;
  if (memberFilter) current.member = memberFilter;

  const now = today();
  const where = {
    ...(admin ? (memberFilter ? { userId: memberFilter } : {}) : { userId: me.id }),
    ...(status === "all" ? {} : { status }),
  };

  const [laptopRows, active, memberOptions] = await Promise.all([
    db.laptop.findMany({
      where,
      orderBy: [{ status: "asc" }, { user: { name: "asc" } }, { name: "asc" }],
      include: { user: { select: { id: true, name: true } } },
    }),
    db.laptop.aggregate({
      where: { status: "ACTIVE", ...(admin ? (memberFilter ? { userId: memberFilter } : {}) : { userId: me.id }) },
      _count: { _all: true },
      _sum: { monthlyCostCents: true },
    }),
    admin ? getMemberOptions() : Promise.resolve(undefined),
  ]);
  const laptops = await withRentStatus(laptopRows, now);
  const alerts = laptops.filter((l) => needsAttention(l.rent));
  const overdue = alerts.filter((l) => l.rent.kind === "OVERDUE").length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active laptops" value={active._count._all} />
        <StatCard label="Monthly rent (active)" value={formatUSD(active._sum.monthlyCostCents ?? 0)} />
        <StatCard
          label="Rent needing attention"
          value={alerts.length}
          detail={alerts.length ? `${overdue} overdue, ${alerts.length - overdue} due within ${DUE_SOON_DAYS} days` : "Nothing due soon"}
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Rent counts as paid once a laptop-rental payment is recorded for it in the current month.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <ParamSelect param="status" label="Status" value={status} defaultValue="ACTIVE" options={STATUS_FILTERS} current={current} />
          {memberOptions ? (
            <ParamSelect
              param="member"
              label="Member"
              value={memberFilter ?? "all"}
              options={[{ value: "all", label: "All members" }, ...memberOptions]}
              current={current}
            />
          ) : null}
        </div>
        <LaptopFormDialog
          today={toDateInput(now)}
          members={memberOptions}
          defaultUserId={memberFilter}
          trigger={
            <Button>
              <PlusIcon />
              Add laptop
            </Button>
          }
        />
      </div>

      {laptops.length === 0 ? (
        <EmptyState
          icon={<LaptopIcon />}
          title="No laptops here"
          description={
            status === "ACTIVE"
              ? "Add a rented laptop to track its monthly cost and record rental payments."
              : "Try a different filter."
          }
        />
      ) : (
        <TableCard>
          <LaptopTable laptops={laptops} showMember={admin} members={memberOptions} now={now} />
        </TableCard>
      )}
    </div>
  );
}
