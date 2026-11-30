import { randomBytes } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { audit } from "@/lib/audit";
import { getCurrentUser } from "@/lib/auth";
import { sqliteFilePath } from "@/lib/db";
import { toDateInput, today } from "@/lib/dates";

/**
 * Admin-only download of a consistent copy of the database (SQLite online backup,
 * safe while the app is running). Receipt files are not included.
 */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return new Response("Not signed in", { status: 401 });
  if (me.role !== "ADMIN") return new Response("Admins only", { status: 403 });

  const tmp = path.join(os.tmpdir(), `da-team-backup-${randomBytes(8).toString("hex")}.db`);
  const source = new Database(sqliteFilePath(), { readonly: true, fileMustExist: true });
  try {
    await source.backup(tmp);
  } finally {
    source.close();
  }
  const bytes = await readFile(tmp);
  await unlink(tmp).catch(() => {});

  await audit({ actorId: me.id, action: "system.backup_downloaded", entityType: "SYSTEM", summary: `${me.name} downloaded a database backup` });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/vnd.sqlite3",
      "Content-Disposition": `attachment; filename="da-team-backup-${toDateInput(today())}.db"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "no-store",
    },
  });
}
