// Shared enum-like values. Stored as strings in the database (see prisma/schema.prisma).

export const APP_NAME = "DA Team";

export const ROLES = ["ADMIN", "MEMBER"] as const;
export type Role = (typeof ROLES)[number];
export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  MEMBER: "Member",
};

export const MEMBER_STATUSES = [
  "CANDIDATE",
  "PREPARING",
  "ASSESSMENT_TAKEN",
  "PASSED",
  "NOT_PASSED",
  "ACTIVE",
  "INACTIVE",
] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const STATUS_META: Record<
  MemberStatus,
  { label: string; description: string; tone: "neutral" | "info" | "progress" | "good" | "bad" | "muted" }
> = {
  CANDIDATE: { label: "Candidate", description: "Interested, not started yet", tone: "neutral" },
  PREPARING: { label: "Preparing", description: "Studying for the assessment", tone: "info" },
  ASSESSMENT_TAKEN: { label: "Assessment taken", description: "Waiting for the result", tone: "progress" },
  PASSED: { label: "Passed", description: "Account approved", tone: "good" },
  NOT_PASSED: { label: "Not passed", description: "Assessment not passed", tone: "bad" },
  ACTIVE: { label: "Active", description: "Working and earning", tone: "good" },
  INACTIVE: { label: "Inactive", description: "No longer working", tone: "muted" },
};

export const TRANSACTION_TYPES = ["INCOME", "EXPENSE"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const CATEGORIES = [
  { value: "DA_PAYOUT", label: "DA payout", type: "INCOME" },
  { value: "OTHER_INCOME", label: "Other income", type: "INCOME" },
  { value: "LAPTOP_RENTAL", label: "Laptop rental", type: "EXPENSE" },
  { value: "INTERNET", label: "Internet", type: "EXPENSE" },
  { value: "SOFTWARE", label: "Software & tools", type: "EXPENSE" },
  { value: "TRANSFER_FEE", label: "Transfer fees", type: "EXPENSE" },
  { value: "OTHER_EXPENSE", label: "Other expense", type: "EXPENSE" },
] as const satisfies ReadonlyArray<{ value: string; label: string; type: TransactionType }>;
export type Category = (typeof CATEGORIES)[number]["value"];

export const CATEGORY_LABELS = Object.fromEntries(
  CATEGORIES.map((c) => [c.value, c.label]),
) as Record<Category, string>;

export const LAPTOP_STATUSES = ["ACTIVE", "ENDED"] as const;
export type LaptopStatus = (typeof LAPTOP_STATUSES)[number];
export const LAPTOP_STATUS_LABELS: Record<LaptopStatus, string> = {
  ACTIVE: "Active",
  ENDED: "Ended",
};

export const ASSESSMENT_TYPES = ["STARTER", "CODING", "QUALIFICATION", "OTHER"] as const;
export type AssessmentType = (typeof ASSESSMENT_TYPES)[number];
export const ASSESSMENT_TYPE_LABELS: Record<AssessmentType, string> = {
  STARTER: "Starter assessment",
  CODING: "Coding assessment",
  QUALIFICATION: "Project qualification",
  OTHER: "Other",
};

export const ASSESSMENT_RESULTS = ["PENDING", "PASSED", "NOT_PASSED"] as const;
export type AssessmentResult = (typeof ASSESSMENT_RESULTS)[number];
export const ASSESSMENT_RESULT_META: Record<AssessmentResult, { label: string; tone: "progress" | "good" | "bad" }> = {
  PENDING: { label: "Waiting for result", tone: "progress" },
  PASSED: { label: "Passed", tone: "good" },
  NOT_PASSED: { label: "Not passed", tone: "bad" },
};

export const RESOURCE_KINDS = ["GUIDE", "PROMPT", "CHECKLIST", "LINK"] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];
export const RESOURCE_KIND_LABELS: Record<ResourceKind, string> = {
  GUIDE: "Guide",
  PROMPT: "Prompt template",
  CHECKLIST: "Checklist",
  LINK: "Link",
};

export const AUDIT_ENTITY_TYPES = [
  "MEMBER",
  "ASSESSMENT",
  "LAPTOP",
  "TRANSACTION",
  "RESOURCE",
  "ACCOUNT",
  "SYSTEM",
] as const;
export type AuditEntityType = (typeof AUDIT_ENTITY_TYPES)[number];
export const AUDIT_ENTITY_LABELS: Record<AuditEntityType, string> = {
  MEMBER: "Members",
  ASSESSMENT: "Assessments",
  LAPTOP: "Laptops",
  TRANSACTION: "Transactions",
  RESOURCE: "Resources",
  ACCOUNT: "Sign-in & accounts",
  SYSTEM: "System",
};

/** Receipts: allowed types and size. */
export const RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
export const RECEIPT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export function assessmentTypeLabel(value: string) {
  return ASSESSMENT_TYPE_LABELS[value as AssessmentType] ?? value;
}

export function categoryLabel(value: string) {
  return CATEGORY_LABELS[value as Category] ?? value;
}

export function statusLabel(value: string) {
  return STATUS_META[value as MemberStatus]?.label ?? value;
}
