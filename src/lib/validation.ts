import { z } from "zod";
import {
  ASSESSMENT_RESULTS,
  ASSESSMENT_TYPES,
  CATEGORIES,
  LAPTOP_STATUSES,
  MEMBER_STATUSES,
  RESOURCE_KINDS,
  ROLES,
  TRANSACTION_TYPES,
} from "@/lib/constants";
import { parseDateInput } from "@/lib/dates";
import { parseUSDToCents } from "@/lib/money";

// ---------- field helpers ----------

const requiredText = (label: string, max = 120) =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const optionalText = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max, "Too long")
    .optional()
    .transform((v) => (v ? v : null));

const email = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address"));

const newPassword = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(200, "Password is too long");

const money = (opts: { allowZero?: boolean } = {}) =>
  z.string().transform((value, ctx) => {
    const cents = parseUSDToCents(value ?? "");
    if (cents === null || (!opts.allowZero && cents === 0)) {
      ctx.addIssue({ code: "custom", message: "Enter an amount like 125.50" });
      return z.NEVER;
    }
    return cents;
  });

const date = z.string().transform((value, ctx) => {
  const d = parseDateInput(value ?? "");
  if (!d) {
    ctx.addIssue({ code: "custom", message: "Pick a date" });
    return z.NEVER;
  }
  return d;
});

const optionalDate = z
  .string()
  .optional()
  .transform((value, ctx) => {
    if (!value) return null;
    const d = parseDateInput(value);
    if (!d) {
      ctx.addIssue({ code: "custom", message: "Pick a valid date" });
      return z.NEVER;
    }
    return d;
  });

const optionalId = z
  .string()
  .optional()
  .transform((v) => (v && v !== "none" ? v : null));

const checkbox = z
  .string()
  .optional()
  .transform((v) => v === "on" || v === "true");

// ---------- auth ----------

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password"),
  next: z.string().optional(),
});

export const setupSchema = z
  .object({
    name: requiredText("Name"),
    email,
    password: newPassword,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

export const changePasswordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password"),
    password: newPassword,
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords don't match" });

// ---------- members ----------

const memberFields = {
  name: requiredText("Name"),
  email,
  role: z.enum(ROLES),
  country: optionalText(80),
  contact: optionalText(160),
  notes: optionalText(),
  joinedAt: date,
};

export const memberCreateSchema = z.object({
  ...memberFields,
  status: z.enum(MEMBER_STATUSES),
  password: newPassword,
});

export const memberUpdateSchema = z.object({
  id: z.string().min(1),
  ...memberFields,
  canLogin: checkbox,
});

export const statusChangeSchema = z.object({
  id: z.string().min(1),
  status: z.enum(MEMBER_STATUSES),
  note: optionalText(500),
});

export const passwordResetSchema = z.object({
  id: z.string().min(1),
  password: newPassword,
});

// ---------- laptops ----------

export const laptopSchema = z
  .object({
    id: optionalId,
    userId: optionalId,
    name: requiredText("Name", 80),
    provider: requiredText("Provider", 120),
    monthlyCost: money({ allowZero: true }),
    billingDay: z
      .string()
      .optional()
      .transform((value, ctx) => {
        if (!value || value === "none") return null;
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1 || n > 31) {
          ctx.addIssue({ code: "custom", message: "Day 1–31" });
          return z.NEVER;
        }
        return n;
      }),
    startDate: date,
    endDate: optionalDate,
    status: z.enum(LAPTOP_STATUSES),
    notes: optionalText(),
  })
  .refine((d) => !d.endDate || d.endDate >= d.startDate, {
    path: ["endDate"],
    message: "End date is before the start date",
  });

export const laptopPaymentSchema = z.object({
  laptopId: z.string().min(1),
  amount: money(),
  occurredAt: date,
  description: optionalText(300),
});

// ---------- assessments ----------

export const assessmentSchema = z
  .object({
    id: optionalId,
    userId: optionalId,
    type: z.enum(ASSESSMENT_TYPES),
    title: requiredText("Title", 120),
    takenAt: date,
    result: z.enum(ASSESSMENT_RESULTS),
    resultAt: optionalDate,
    notes: optionalText(10000),
  })
  .refine((d) => !d.resultAt || d.resultAt >= d.takenAt, {
    path: ["resultAt"],
    message: "Result date is before the assessment date",
  });

// ---------- resources ----------

export const resourceSchema = z.object({
  id: optionalId,
  kind: z.enum(RESOURCE_KINDS),
  title: requiredText("Title", 120),
  summary: optionalText(240),
  body: z.string().max(50000, "Too long").default(""),
  url: z
    .string()
    .trim()
    .optional()
    .transform((v, ctx) => {
      if (!v) return null;
      try {
        const u = new URL(v);
        if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
        return u.toString();
      } catch {
        ctx.addIssue({ code: "custom", message: "Enter a full link starting with https://" });
        return z.NEVER;
      }
    }),
  pinned: checkbox,
});

// ---------- transactions ----------

const categoryValues = CATEGORIES.map((c) => c.value) as [string, ...string[]];

export const transactionSchema = z
  .object({
    id: optionalId,
    userId: optionalId,
    type: z.enum(TRANSACTION_TYPES),
    category: z.enum(categoryValues, "Pick a category"),
    amount: money(),
    occurredAt: date,
    description: optionalText(300),
    laptopId: optionalId,
  })
  .refine((d) => CATEGORIES.some((c) => c.value === d.category && c.type === d.type), {
    path: ["category"],
    message: "This category doesn't match the type",
  });
