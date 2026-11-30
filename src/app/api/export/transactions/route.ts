import { getCurrentUser } from "@/lib/auth";
import { categoryLabel } from "@/lib/constants";
import { csvResponse, toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { monthKey, toDateInput, today } from "@/lib/dates";
import { parseTransactionFilters } from "@/lib/transaction-filters";

/** CSV of transactions, using the same filters (and permissions) as the Transactions page. */
export async function GET(request: Request) {
  const me = await getCurrentUser();
  if (!me) return new Response("Not signed in", { status: 401 });

  const sp = Object.fromEntries(new URL(request.url).searchParams);
  const { where, month } = parseTransactionFilters(sp, me);
  const rows = await db.transaction.findMany({
    where,
    orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
    include: {
      user: { select: { name: true, email: true } },
      laptop: { select: { name: true } },
      _count: { select: { attachments: true } },
    },
  });

  const csv = toCsv(
    ["Date", "Member", "Member email", "Type", "Category", "Amount (USD)", "Signed amount (USD)", "Description", "Laptop", "Receipts"],
    rows.map((t) => [
      toDateInput(t.occurredAt),
      t.user.name,
      t.user.email,
      t.type === "INCOME" ? "Income" : "Expense",
      categoryLabel(t.category),
      (t.amountCents / 100).toFixed(2),
      ((t.type === "INCOME" ? t.amountCents : -t.amountCents) / 100).toFixed(2),
      t.description,
      t.laptop?.name,
      t._count.attachments,
    ]),
  );
  const scope = month ? monthKey(month) : `all-to-${toDateInput(today())}`;
  return csvResponse(csv, `transactions-${scope}.csv`);
}
