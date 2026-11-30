import "server-only";
import path from "node:path";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.");
  }
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}

export const db = globalForPrisma.prisma ?? createClient();

/** Absolute path of the SQLite database file (from DATABASE_URL="file:..."). */
export function sqliteFilePath() {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.startsWith("file:")) throw new Error("DATABASE_URL is not a SQLite file URL");
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), url.slice("file:".length));
}

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
