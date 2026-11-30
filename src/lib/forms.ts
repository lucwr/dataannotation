import type { z } from "zod";

/** Result returned by every form Server Action and consumed by useActionState. */
export type FormState =
  | {
      ok?: boolean;
      message?: string;
      error?: string;
      fieldErrors?: Record<string, string>;
    }
  | undefined;

/** First error message per top-level field. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export function invalid(error: z.ZodError): FormState {
  return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(error) };
}

/** FormData -> plain object of strings (files and repeated keys are ignored). */
export function formToObject(formData: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string" && !(key in out) && !key.startsWith("$ACTION")) {
      out[key] = value;
    }
  }
  return out;
}
