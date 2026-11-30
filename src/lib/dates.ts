// Calendar dates (transaction dates, rental periods) are stored as UTC midnight
// and always formatted in UTC, so a date never shifts by a day across time zones.

const dateFmt = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const monthFmt = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", timeZone: "UTC" });
const monthShortFmt = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const monthShortYearFmt = new Intl.DateTimeFormat("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });

/** "YYYY-MM-DD" -> Date at UTC midnight, or null when invalid. */
export function parseDateInput(value: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCMonth() === Number(m[2]) - 1 ? d : null;
}

/** Date -> "YYYY-MM-DD" (UTC) for <input type="date">. */
export function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** Today's calendar date in the server's local time zone, as UTC midnight. */
export function today(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

export function formatDate(date: Date) {
  return dateFmt.format(date);
}

// Real timestamps (audit log, uploads) are shown in the server's local time zone.
const dateTimeFmt = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const timeFmt = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

export function formatDateTime(date: Date) {
  return dateTimeFmt.format(date);
}
export function formatTime(date: Date) {
  return timeFmt.format(date);
}
export function formatDay(date: Date) {
  return dayFmt.format(date);
}

export function startOfMonth(date: Date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export function addMonths(date: Date, months: number) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1));
}

/** "YYYY-MM" key for grouping. */
export function monthKey(date: Date) {
  return date.toISOString().slice(0, 7);
}

/** "YYYY-MM" -> first day of that month (UTC), or null. */
export function parseMonthKey(value: string | undefined | null): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})$/.exec(value);
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return new Date(Date.UTC(Number(m[1]), month - 1, 1));
}

export function formatMonth(date: Date) {
  return monthFmt.format(date);
}

/** "Nov" for the current year, "Nov 25" otherwise. */
export function formatMonthShort(date: Date, reference: Date) {
  return date.getUTCFullYear() === reference.getUTCFullYear()
    ? monthShortFmt.format(date)
    : monthShortYearFmt.format(date).replace(" ", " ’");
}

/** Next due date for a rental billed on `billingDay` each month, on or after `from`. */
export function nextBillingDate(billingDay: number, from: Date) {
  const clamp = (y: number, m: number) => {
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, m, Math.min(billingDay, last)));
  };
  const y = from.getUTCFullYear();
  const m = from.getUTCMonth();
  const thisMonth = clamp(y, m);
  return thisMonth >= from ? thisMonth : clamp(y, m + 1);
}

export function daysBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}
