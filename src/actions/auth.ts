"use server";

import { redirect } from "next/navigation";
import { audit } from "@/lib/audit";
import { db } from "@/lib/db";
import {
  createSession,
  currentSessionId,
  destroySession,
  requireUser,
} from "@/lib/auth";
import { formToObject, invalid, type FormState } from "@/lib/forms";
import { hashPassword, verifyPassword } from "@/lib/password";
import { changePasswordSchema, loginSchema, setupSchema } from "@/lib/validation";

// Simple in-memory brute-force protection: 5 failures per email locks it for 15 minutes.
const MAX_FAILURES = 5;
const LOCK_MS = 15 * 60 * 1000;
const failures = new Map<string, { count: number; first: number }>();

function isLocked(key: string) {
  const entry = failures.get(key);
  if (!entry) return false;
  if (Date.now() - entry.first > LOCK_MS) {
    failures.delete(key);
    return false;
  }
  return entry.count >= MAX_FAILURES;
}

function recordFailure(key: string) {
  const entry = failures.get(key);
  if (!entry || Date.now() - entry.first > LOCK_MS) {
    failures.set(key, { count: 1, first: Date.now() });
  } else {
    entry.count += 1;
  }
}

function safeNext(next: string | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);
  const { email, password, next } = parsed.data;

  if (isLocked(email)) {
    return { error: "Too many failed attempts. Try again in 15 minutes." };
  }

  try {
    const user = await db.user.findUnique({ where: { email } });
    const valid = await verifyPassword(password, user?.passwordHash);
    if (!user || !valid) {
      recordFailure(email);
      if (user && isLocked(email)) {
        await audit({
          actorId: null,
          action: "auth.locked",
          entityType: "ACCOUNT",
          entityId: user.id,
          summary: `Sign-in for ${user.name} locked for 15 minutes after ${MAX_FAILURES} wrong passwords`,
        });
      }
      return { error: "Incorrect email or password." };
    }
    if (!user.canLogin) {
      return { error: "Your sign-in has been disabled. Contact an admin." };
    }
    failures.delete(email);
    await createSession(user.id);
    await audit({ actorId: user.id, action: "auth.signed_in", entityType: "ACCOUNT", entityId: user.id, summary: `${user.name} signed in` });
  } catch (error) {
    console.error("[login] failed:", error);
    return { error: "Couldn't sign in. The terminal running the app shows the reason." };
  }
  redirect(safeNext(next));
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

/** Creates the very first admin account. Refuses once any user exists. */
export async function setupAdmin(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = setupSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);

  try {
    if ((await db.user.count()) > 0) {
      return { error: "Setup is already complete. Sign in instead." };
    }
    const { name, email, password } = parsed.data;
    const passwordHash = await hashPassword(password);
    const user = await db.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "ADMIN",
        status: "ACTIVE",
        statusChanges: { create: { toStatus: "ACTIVE", note: "Initial admin account" } },
      },
    });
    await createSession(user.id);
    await audit({ actorId: user.id, action: "auth.setup", entityType: "SYSTEM", entityId: user.id, summary: `${name} created the admin account` });
  } catch (error) {
    console.error("[setup] failed:", error);
    return { error: "Couldn't create the account. The terminal running the app shows the reason." };
  }
  redirect("/");
}

export async function changeOwnPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const me = await requireUser();
  const parsed = changePasswordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return invalid(parsed.error);

  const user = await db.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await verifyPassword(parsed.data.current, user.passwordHash))) {
    return { fieldErrors: { current: "Current password is incorrect" } };
  }

  const keep = await currentSessionId();
  const passwordHash = await hashPassword(parsed.data.password);
  await db.$transaction([
    db.user.update({ where: { id: me.id }, data: { passwordHash } }),
    // Sign out every other device.
    db.session.deleteMany({ where: { userId: me.id, NOT: { id: keep ?? "" } } }),
  ]);
  await audit({ actorId: me.id, action: "auth.password_changed", entityType: "ACCOUNT", entityId: me.id, summary: `${me.name} changed their password` });
  return { ok: true, message: "Password updated. Other devices were signed out." };
}
