/**
 * Backs up the database and receipt files into backups/<timestamp>/ and keeps the newest 30 backups.
 * Safe to run while the app is running (uses SQLite's online backup).
 *
 *   npm run backup
 *
 * Restore: stop the app, copy backups/<timestamp>/da.db over prisma/dev.db and
 * backups/<timestamp>/uploads over data/uploads, then start the app again.
 */
import "dotenv/config";
import { cp, mkdir, readdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import Database from "better-sqlite3";

const KEEP = 30;
const url = process.env.DATABASE_URL ?? "";
if (!url.startsWith("file:")) throw new Error("DATABASE_URL must be a SQLite file URL");
const dbPath = path.resolve(process.cwd(), url.slice("file:".length));
const uploadDir = path.resolve(process.env.UPLOAD_DIR || path.join(process.cwd(), "data", "uploads"));
const backupRoot = path.resolve(process.cwd(), "backups");

const stamp = new Date().toISOString().replace(/[:T]/g, "-").slice(0, 19);
const target = path.join(backupRoot, stamp);
await mkdir(target, { recursive: true });

const source = new Database(dbPath, { readonly: true, fileMustExist: true });
await source.backup(path.join(target, "da.db"));
source.close();

let receipts = 0;
try {
  await stat(uploadDir);
  await cp(uploadDir, path.join(target, "uploads"), { recursive: true });
  receipts = (await readdir(uploadDir)).length;
} catch {
  // No uploads yet.
}

// Prune old backups (folders named by timestamp sort chronologically).
const all = (await readdir(backupRoot, { withFileTypes: true }))
  .filter((d) => d.isDirectory() && /^\d{4}-\d{2}-\d{2}-/.test(d.name))
  .map((d) => d.name)
  .sort();
for (const old of all.slice(0, Math.max(0, all.length - KEEP))) {
  await rm(path.join(backupRoot, old), { recursive: true, force: true });
}

console.log(`Backup written to ${target} (database + ${receipts} receipt file(s)). Keeping the newest ${KEEP}.`);
