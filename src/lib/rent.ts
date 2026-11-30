import { addMonths, daysBetween, monthKey, nextBillingDate, startOfMonth } from "@/lib/dates";

export type RentStatus =
  | { kind: "PAID"; nextDue: Date }
  | { kind: "OVERDUE"; due: Date; days: number }
  | { kind: "DUE_SOON"; due: Date; days: number }
  | { kind: "UPCOMING"; due: Date; days: number }
  | { kind: "NOT_STARTED" }
  | { kind: "NO_DAY" };

/** Days before the due date when a rental counts as "due soon". */
export const DUE_SOON_DAYS = 5;

/** Billing date inside the month of `month` (clamped to the month's last day). */
function dueInMonth(billingDay: number, month: Date) {
  return nextBillingDate(billingDay, startOfMonth(month));
}

/**
 * Rent status for the current month: a rental is "paid" once a laptop-rental
 * transaction for it is recorded in the same calendar month as today.
 */
export function rentStatus(
  laptop: { billingDay: number | null; startDate: Date; status: string },
  paidMonths: ReadonlySet<string>,
  today: Date,
): RentStatus {
  if (laptop.status !== "ACTIVE" || laptop.billingDay === null) return { kind: "NO_DAY" };
  const due = dueInMonth(laptop.billingDay, today);
  if (paidMonths.has(monthKey(today))) {
    return { kind: "PAID", nextDue: dueInMonth(laptop.billingDay, addMonths(startOfMonth(today), 1)) };
  }
  if (laptop.startDate > due) {
    // Rental started after this month's billing day: first payment is next month.
    return { kind: "NOT_STARTED" };
  }
  const days = daysBetween(today, due);
  if (days < 0) return { kind: "OVERDUE", due, days: -days };
  if (days <= DUE_SOON_DAYS) return { kind: "DUE_SOON", due, days };
  return { kind: "UPCOMING", due, days };
}

export function needsAttention(status: RentStatus) {
  return status.kind === "OVERDUE" || status.kind === "DUE_SOON";
}
