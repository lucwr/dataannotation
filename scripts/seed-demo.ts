/**
 * Fills a database with realistic DEMO data (fake members, laptops, 12 months of transactions).
 *
 *   npm run db:seed-demo                      # refuses if the database already has users
 *   npm run db:seed-demo -- --force           # adds demo data anyway (don't do this on real data)
 *
 * Tip: point it at a separate file to keep demo data away from your real database:
 *   PowerShell:  $env:DATABASE_URL="file:./prisma/demo.db"; npx prisma migrate deploy; npm run db:seed-demo
 *
 * Every demo account uses the password "demo-password". The admin is admin@demo.local.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { STARTER_RESOURCES } from "../src/lib/starter-resources";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

// Deterministic pseudo-random numbers so the demo looks the same every run.
let seed = 42;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const between = (min: number, max: number) => Math.round(min + rand() * (max - min));

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d));

async function main() {
  const force = process.argv.includes("--force");
  if (!force && (await db.user.count()) > 0) {
    console.error("This database already has users. Re-run with --force to add demo data anyway.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash("demo-password", 10);
  const now = new Date();
  const thisMonth = utc(now.getFullYear(), now.getMonth(), 1);

  const admin = await db.user.create({
    data: {
      name: "Alex Morgan",
      email: "admin@demo.local",
      passwordHash,
      role: "ADMIN",
      status: "ACTIVE",
      country: "Canada",
      joinedAt: utc(now.getFullYear() - 1, now.getMonth(), 3),
      statusChanges: { create: { toStatus: "ACTIVE", note: "Initial admin account" } },
    },
  });

  const people = [
    { name: "Priya Shah", status: "ACTIVE", country: "United Kingdom", monthsActive: 11, earn: [900, 2100] },
    { name: "Daniel Okafor", status: "ACTIVE", country: "Canada", monthsActive: 8, earn: [600, 1600] },
    { name: "Maria Lopez", status: "ACTIVE", country: "United States", monthsActive: 5, earn: [400, 1300] },
    { name: "Tom Becker", status: "PASSED", country: "Australia", monthsActive: 1, earn: [150, 400] },
    { name: "Aisha Rahman", status: "ASSESSMENT_TAKEN", country: "United Kingdom", monthsActive: 0, earn: [0, 0] },
    { name: "Lucas Silva", status: "PREPARING", country: "Canada", monthsActive: 0, earn: [0, 0] },
    { name: "Emma Wilson", status: "CANDIDATE", country: "United States", monthsActive: 0, earn: [0, 0] },
    { name: "Kenji Sato", status: "NOT_PASSED", country: "New Zealand", monthsActive: 0, earn: [0, 0] },
  ] as const;

  for (const [i, p] of people.entries()) {
    const joined = utc(now.getFullYear(), now.getMonth() - Math.max(p.monthsActive, 1) - 1, between(1, 25));
    const member = await db.user.create({
      data: {
        name: p.name,
        email: `${p.name.split(" ")[0]!.toLowerCase()}@demo.local`,
        passwordHash,
        status: p.status,
        country: p.country,
        contact: `@${p.name.split(" ")[0]!.toLowerCase()}`,
        joinedAt: joined,
        statusChanges: {
          create: [
            { toStatus: "CANDIDATE", note: "Member added", changedById: admin.id, createdAt: joined },
            ...(p.status !== "CANDIDATE"
              ? [{ fromStatus: "CANDIDATE", toStatus: p.status, changedById: admin.id, createdAt: new Date(joined.getTime() + 9 * 864e5) }]
              : []),
          ],
        },
      },
    });

    // Assessment history that matches the pipeline status.
    const starterResult = { ACTIVE: "PASSED", PASSED: "PASSED", ASSESSMENT_TAKEN: "PENDING", NOT_PASSED: "NOT_PASSED" }[
      p.status as string
    ];
    if (starterResult) {
      const takenAt = new Date(joined.getTime() + 7 * 864e5);
      await db.assessment.create({
        data: {
          userId: member.id,
          type: "STARTER",
          title: "Starter assessment",
          takenAt,
          result: starterResult,
          resultAt: starterResult === "PENDING" ? null : new Date(takenAt.getTime() + 5 * 864e5),
          notes:
            starterResult === "NOT_PASSED"
              ? "Rushed the writing section. Next time: slow down and re-read every requirement."
              : "Prepared with the quality checklist. Took about 2 hours.",
          createdById: member.id,
        },
      });
    }
    if (p.status === "ACTIVE" && p.monthsActive > 4) {
      const takenAt = utc(now.getFullYear(), now.getMonth() - 2, 10);
      await db.assessment.create({
        data: {
          userId: member.id,
          type: "QUALIFICATION",
          title: "Project qualification (coding)",
          takenAt,
          result: "PASSED",
          resultAt: new Date(takenAt.getTime() + 3 * 864e5),
          createdById: member.id,
        },
      });
    }

    // Members who are working rent a laptop.
    if (p.monthsActive > 0 || p.status === "ASSESSMENT_TAKEN") {
      const months = Math.max(p.monthsActive, 1);
      const laptop = await db.laptop.create({
        data: {
          name: `Laptop ${String.fromCharCode(65 + i)}`,
          provider: i % 2 ? "RemoteDesk Rentals" : "CloudBook Hire",
          monthlyCostCents: (i % 2 ? 95 : 120) * 100,
          billingDay: between(1, 28),
          startDate: utc(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - months + 1, 1),
          userId: member.id,
        },
      });

      for (let m = 0; m < months; m++) {
        const month = utc(thisMonth.getUTCFullYear(), thisMonth.getUTCMonth() - m, 1);
        const lastDay = m === 0 ? Math.max(1, now.getDate()) : 28;
        // Rent
        await db.transaction.create({
          data: {
            type: "EXPENSE",
            category: "LAPTOP_RENTAL",
            amountCents: laptop.monthlyCostCents,
            occurredAt: utc(month.getUTCFullYear(), month.getUTCMonth(), Math.min(laptop.billingDay ?? 1, lastDay)),
            description: `Rental payment: ${laptop.name}`,
            userId: member.id,
            laptopId: laptop.id,
            createdById: member.id,
          },
        });
        // Weekly-ish DA payouts
        if (p.monthsActive > 0) {
          for (let w = 0; w < 4; w++) {
            const day = Math.min(1 + w * 7 + between(0, 3), lastDay);
            if (m === 0 && day > lastDay) continue;
            await db.transaction.create({
              data: {
                type: "INCOME",
                category: "DA_PAYOUT",
                amountCents: Math.round(between(p.earn[0], p.earn[1]) / 4) * 100 + between(0, 99),
                occurredAt: utc(month.getUTCFullYear(), month.getUTCMonth(), day),
                description: "Weekly payout",
                userId: member.id,
                createdById: member.id,
              },
            });
          }
          if (rand() < 0.7) {
            await db.transaction.create({
              data: {
                type: "EXPENSE",
                category: "TRANSFER_FEE",
                amountCents: between(300, 1800),
                occurredAt: utc(month.getUTCFullYear(), month.getUTCMonth(), Math.min(15, lastDay)),
                description: "PayPal withdrawal fee",
                userId: member.id,
                createdById: member.id,
              },
            });
          }
        }
      }
    }
  }

  await db.resource.createMany({
    data: STARTER_RESOURCES.map((r) => ({ ...r, url: r.url ?? null, pinned: r.pinned ?? false, authorId: admin.id })),
  });

  console.log(`Demo data created. Sign in as admin@demo.local / demo-password (or any <firstname>@demo.local).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
