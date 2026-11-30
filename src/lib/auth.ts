import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { db } from "@/lib/db";
import type { Role } from "@/lib/constants";

export const SESSION_COOKIE = "da_session";
const SESSION_DAYS = 30;

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Creates a database-backed session and sets the cookie. Call from Server Actions only. */
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.session.create({ data: { id: hashToken(token), userId, expiresAt } });
  // Mark the cookie Secure whenever the connection is HTTPS. (Basing this on NODE_ENV would make
  // browsers silently drop the cookie on plain-http addresses other than localhost.)
  const proto = (await headers()).get("x-forwarded-proto") ?? "";
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: proto.split(",")[0]!.trim() === "https",
    path: "/",
    expires: expiresAt,
  });
}

/** Deletes the current session (if any) and clears the cookie. Call from Server Actions only. */
export async function destroySession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { id: hashToken(token) } });
  }
  store.delete(SESSION_COOKIE);
}

/** Id of the current session row, used to keep it alive when revoking a user's other sessions. */
export async function currentSessionId() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? hashToken(token) : null;
}

/**
 * Reads the session cookie and returns the signed-in user, or null.
 * Deduplicated per request with React `cache`, so layouts and pages can all call it.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // Wait for a real request: SQLite queries complete synchronously and pages use the
  // current date, so nothing user-specific may run during Next's (runtime) prerenders.
  await connection();
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: { select: { id: true, name: true, email: true, role: true, canLogin: true } } },
  });
  if (!session || session.expiresAt < new Date() || !session.user.canLogin) {
    return null;
  }
  const { id, name, email, role } = session.user;
  return { id, name, email, role: role as Role };
});

/** Returns the signed-in user or redirects to /login. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** Returns the signed-in admin or redirects home. */
export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

export function isAdmin(user: CurrentUser) {
  return user.role === "ADMIN";
}

/** Admins can act on anyone; members only on themselves. */
export function canAccessMember(user: CurrentUser, memberId: string) {
  return user.role === "ADMIN" || user.id === memberId;
}
