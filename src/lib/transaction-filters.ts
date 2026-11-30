import type { Prisma } from "@/generated/prisma/client";
import type { CurrentUser } from "@/lib/auth";
import { CATEGORIES, type TransactionType } from "@/lib/constants";
import { addMonths, monthKey, parseMonthKey } from "@/lib/dates";

type Params = Record<string, string | string[] | undefined>;

/** Parses the Transactions filters from the URL. Members are always limited to their own records. */
export function parseTransactionFilters(sp: Params, me: CurrentUser) {
  const admin = me.role === "ADMIN";
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

  const month = parseMonthKey(str(sp.month));
  const rawType = str(sp.type);
  const type: TransactionType | undefined = rawType === "INCOME" || rawType === "EXPENSE" ? rawType : undefined;
  const category = CATEGORIES.some((c) => c.value === str(sp.category)) ? str(sp.category) : undefined;
  const member = admin ? str(sp.member) : undefined;

  /** The active filters, as URL params (used to keep filters when changing one). */
  const current: Record<string, string> = {};
  if (month) current.month = monthKey(month);
  if (type) current.type = type;
  if (category) current.category = category;
  if (member) current.member = member;

  const where: Prisma.TransactionWhereInput = {
    userId: admin ? member : me.id,
    ...(month ? { occurredAt: { gte: month, lt: addMonths(month, 1) } } : {}),
    ...(type ? { type } : {}),
    ...(category ? { category } : {}),
  };

  return { admin, month, type, category, member, current, where };
}
