import { Suspense } from "react";
import type { Metadata } from "next";
import { DownloadIcon, PlusIcon, ReceiptTextIcon } from "lucide-react";
import { EmptyState, PageHeader, PageSkeleton, StatCard, TableCard } from "@/components/page";
import { ParamSelect } from "@/components/param-select";
import { TransactionDialog } from "@/components/transaction-dialog";
import { TransactionTable, transactionRowInclude } from "@/components/transaction-table";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { CATEGORIES } from "@/lib/constants";
import { addMonths, formatMonth, monthKey, startOfMonth, toDateInput, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatSignedUSD, formatUSD } from "@/lib/money";
import { getLaptopOptions, getMemberOptions } from "@/lib/queries";
import { parseTransactionFilters } from "@/lib/transaction-filters";

export const metadata: Metadata = { title: "Transactions" };

const PAGE_SIZE = 200;

const TYPE_FILTERS = [
  { value: "all", label: "Income & expenses" },
  { value: "INCOME", label: "Income only" },
  { value: "EXPENSE", label: "Expenses only" },
];

export default function TransactionsPage({ searchParams }: PageProps<"/transactions">) {
  return (
    <div className="space-y-6">
      <PageHeader title="Transactions" description="DA payouts and costs, in USD." />
      <Suspense fallback={<PageSkeleton />}>
        <Transactions searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Transactions({ searchParams }: Pick<PageProps<"/transactions">, "searchParams">) {
  const me = await requireUser();
  const sp = await searchParams;
  const now = today();
  const { admin, month, type, category, member, current, where } = parseTransactionFilters(sp, me);
  const exportHref = `/api/export/transactions${Object.keys(current).length ? `?${new URLSearchParams(current)}` : ""}`;

  const [rows, sums, count, memberOptions, laptops] = await Promise.all([
    db.transaction.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      take: PAGE_SIZE,
      include: transactionRowInclude,
    }),
    db.transaction.groupBy({ by: ["type"], where, _sum: { amountCents: true } }),
    db.transaction.count({ where }),
    admin ? getMemberOptions() : Promise.resolve(undefined),
    getLaptopOptions(me),
  ]);
  const income = sums.find((s) => s.type === "INCOME")?._sum.amountCents ?? 0;
  const expense = sums.find((s) => s.type === "EXPENSE")?._sum.amountCents ?? 0;

  // Month options: the last 24 months.
  const thisMonth = startOfMonth(now);
  const monthOptions = [
    { value: "all", label: "All time" },
    ...Array.from({ length: 24 }, (_, i) => {
      const m = addMonths(thisMonth, -i);
      return { value: monthKey(m), label: formatMonth(m) };
    }),
  ];
  const categoryOptions = [
    { value: "all", label: "All categories" },
    ...CATEGORIES.filter((c) => !type || c.type === type).map((c) => ({ value: c.value, label: c.label })),
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Income" value={formatUSD(income)} detail={month ? formatMonth(month) : "All time"} />
        <StatCard label="Expenses" value={formatUSD(expense)} detail={month ? formatMonth(month) : "All time"} />
        <StatCard label="Net" value={formatSignedUSD(income - expense)} detail={`${count} transaction${count === 1 ? "" : "s"}`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <ParamSelect param="month" label="Month" value={current.month ?? "all"} options={monthOptions} current={current} />
          <ParamSelect param="type" label="Type" value={type ?? "all"} options={TYPE_FILTERS} current={current} />
          <ParamSelect
            param="category"
            label="Category"
            value={category ?? "all"}
            options={categoryOptions}
            current={current}
          />
          {memberOptions ? (
            <ParamSelect
              param="member"
              label="Member"
              value={member ?? "all"}
              options={[{ value: "all", label: "All members" }, ...memberOptions]}
              current={current}
            />
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <a href={exportHref} download>
              <DownloadIcon />
              Export CSV
            </a>
          </Button>
          <TransactionDialog
            today={toDateInput(now)}
            members={memberOptions}
            laptops={laptops}
            defaultUserId={member ?? (admin ? undefined : me.id)}
            defaultType={type ?? "INCOME"}
            trigger={
              <Button>
                <PlusIcon />
                Add transaction
              </Button>
            }
          />
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<ReceiptTextIcon />}
          title="No transactions found"
          description={
            Object.keys(current).length
              ? "Nothing matches these filters."
              : "Record DA payouts as income, and laptop rent, internet or fees as expenses."
          }
        />
      ) : (
        <>
          <TableCard>
            <TransactionTable
              transactions={rows}
              showMember={admin}
              members={memberOptions}
              laptops={laptops}
              today={toDateInput(now)}
            />
          </TableCard>
          {count > rows.length ? (
            <p className="text-center text-xs text-muted-foreground">
              Showing the latest {rows.length} of {count}. Filter by month to see older entries.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
