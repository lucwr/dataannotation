// All money is stored as integer USD cents to avoid floating-point drift.

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const usdCompact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatUSD(cents: number) {
  return usd.format(cents / 100);
}

/** Like formatUSD but with an explicit + for positive values (for nets and deltas). */
export function formatSignedUSD(cents: number) {
  const s = usd.format(Math.abs(cents) / 100);
  if (cents > 0) return `+${s}`;
  if (cents < 0) return `−${s}`;
  return s;
}

/** Axis-tick style: whole dollars under $10,000 ("$2,500"), compact above ("$12.5K"). */
export function formatUSDTick(cents: number, axisMaxCents: number) {
  return axisMaxCents < 1_000_000 ? usdWhole.format(cents / 100) : usdCompact.format(cents / 100);
}

/** Parse user input like "1,234.5" or "$12" into cents. Returns null when invalid. */
export function parseUSDToCents(input: string): number | null {
  const cleaned = input.trim().replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [whole, frac = ""] = cleaned.split(".");
  const cents = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** Cents -> "12.34" for prefilling an input. */
export function centsToInput(cents: number) {
  return (cents / 100).toFixed(2);
}
