import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import type { CurrentUser } from "@/lib/auth";
import { addMonths, formatMonth, formatMonthShort, monthKey, nextBillingDate, startOfMonth } from "@/lib/dates";
import { needsAttention, rentStatus, type RentStatus } from "@/lib/rent";

/** Options for member pickers (admins only). */
export async function getMemberOptions() {
  const members = await db.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  return members.map((m) => ({ value: m.id, label: m.name }));
}

/** Laptops a user may link transactions to (all for admins, own for members). */
export async function getLaptopOptions(user: CurrentUser) {
  return db.laptop.findMany({
    where: user.role === "ADMIN" ? {} : { userId: user.id },
    orderBy: [{ status: "asc" }, { name: "asc" }],
    select: { id: true, name: true, userId: true },
  });
}

export type MonthBucket = {
  key: string;
  label: string;
  fullLabel: string;
  incomeCents: number;
  expenseCents: number;
  netCents: number;
};

/** Income and expenses per month for the last `months` months (including the current one). */
export async function getMonthlyCashflow({
  userId,
  now,
  months = 12,
}: {
  userId?: string;
  now: Date;
  months?: number;
}): Promise<MonthBucket[]> {
  const current = startOfMonth(now);
  const start = addMonths(current, -(months - 1));
  const end = addMonths(current, 1);

  const rows = await db.transaction.findMany({
    where: { ...(userId ? { userId } : {}), occurredAt: { gte: start, lt: end } },
    select: { type: true, amountCents: true, occurredAt: true },
  });

  const buckets = new Map<string, MonthBucket>();
  for (let i = 0; i < months; i++) {
    const month = addMonths(start, i);
    buckets.set(monthKey(month), {
      key: monthKey(month),
      label: formatMonthShort(month, current),
      fullLabel: formatMonth(month),
      incomeCents: 0,
      expenseCents: 0,
      netCents: 0,
    });
  }
  for (const row of rows) {
    const bucket = buckets.get(monthKey(row.occurredAt));
    if (!bucket) continue;
    if (row.type === "INCOME") bucket.incomeCents += row.amountCents;
    else bucket.expenseCents += row.amountCents;
  }
  for (const b of buckets.values()) b.netCents = b.incomeCents - b.expenseCents;
  return [...buckets.values()];
}

/** All-time income/expense totals. */
export async function getTotals(userId?: string) {
  const groups = await db.transaction.groupBy({
    by: ["type"],
    where: userId ? { userId } : {},
    _sum: { amountCents: true },
  });
  const income = groups.find((g) => g.type === "INCOME")?._sum.amountCents ?? 0;
  const expense = groups.find((g) => g.type === "EXPENSE")?._sum.amountCents ?? 0;
  return { incomeCents: income, expenseCents: expense, netCents: income - expense };
}

/** Per-member income/expense within [from, to). */
export async function getMemberTotals(from: Date, to: Date) {
  const groups = await db.transaction.groupBy({
    by: ["userId", "type"],
    where: { occurredAt: { gte: from, lt: to } },
    _sum: { amountCents: true },
  });
  const out = new Map<string, { incomeCents: number; expenseCents: number }>();
  for (const g of groups) {
    const entry = out.get(g.userId) ?? { incomeCents: 0, expenseCents: 0 };
    if (g.type === "INCOME") entry.incomeCents += g._sum.amountCents ?? 0;
    else entry.expenseCents += g._sum.amountCents ?? 0;
    out.set(g.userId, entry);
  }
  return out;
}

/** Which months each laptop's rent was recorded in, for the given laptops (current month only). */
export async function getPaidRentMonths(laptopIds: string[], today: Date) {
  const monthStart = startOfMonth(today);
  const payments = laptopIds.length
    ? await db.transaction.findMany({
        where: {
          laptopId: { in: laptopIds },
          category: "LAPTOP_RENTAL",
          occurredAt: { gte: monthStart, lt: addMonths(monthStart, 1) },
        },
        select: { laptopId: true, occurredAt: true },
      })
    : [];
  const paid = new Map<string, Set<string>>();
  for (const p of payments) {
    if (!p.laptopId) continue;
    const set = paid.get(p.laptopId) ?? new Set<string>();
    set.add(monthKey(p.occurredAt));
    paid.set(p.laptopId, set);
  }
  return (laptopId: string) => paid.get(laptopId) ?? new Set<string>();
}

const RENT_ORDER: Record<RentStatus["kind"], number> = {
  OVERDUE: 0,
  DUE_SOON: 1,
  UPCOMING: 2,
  NOT_STARTED: 3,
  PAID: 4,
  NO_DAY: 5,
};

/** Active rentals with this month's rent status, most urgent first. */
export async function getUpcomingRentals({ userId, today }: { userId?: string; today: Date }) {
  const laptops = await db.laptop.findMany({
    where: { status: "ACTIVE", ...(userId ? { userId } : {}) },
    include: { user: { select: { id: true, name: true } } },
  });
  const paidMonths = await getPaidRentMonths(
    laptops.map((l) => l.id),
    today,
  );
  return laptops
    .map((l) => {
      const rent = rentStatus(l, paidMonths(l.id), today);
      const nextDue =
        rent.kind === "PAID" ? rent.nextDue : "due" in rent ? rent.due : l.billingDay ? nextBillingDate(l.billingDay, today) : null;
      return { ...l, rent, nextDue };
    })
    .sort(
      (a, b) =>
        RENT_ORDER[a.rent.kind] - RENT_ORDER[b.rent.kind] ||
        (a.nextDue?.getTime() ?? Infinity) - (b.nextDue?.getTime() ?? Infinity),
    );
}

/**
 * Number of active rentals that are overdue or due soon (for the nav badge).
 * Deduplicated per request, since the desktop and mobile navigation both ask.
 */
export const countRentAlerts = cache(async (userId: string | null, todayKey: string) => {
  const rentals = await getUpcomingRentals({ userId: userId ?? undefined, today: new Date(`${todayKey}T00:00:00.000Z`) });
  return rentals.filter((r) => needsAttention(r.rent)).length;
});

/** Adds this month's rent status to each laptop row. */
export async function withRentStatus<T extends { id: string; billingDay: number | null; startDate: Date; status: string }>(
  laptops: T[],
  today: Date,
) {
  const paidMonths = await getPaidRentMonths(
    laptops.map((l) => l.id),
    today,
  );
  return laptops.map((l) => ({ ...l, rent: rentStatus(l, paidMonths(l.id), today) }));
}
