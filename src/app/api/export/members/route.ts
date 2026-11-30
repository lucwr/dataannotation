import { getCurrentUser } from "@/lib/auth";
import { ROLE_LABELS, statusLabel, type Role } from "@/lib/constants";
import { csvResponse, toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { toDateInput, today } from "@/lib/dates";
import { getTotals } from "@/lib/queries";

/** Admin-only CSV of all members with their all-time totals. */
export async function GET() {
  const me = await getCurrentUser();
  if (!me) return new Response("Not signed in", { status: 401 });
  if (me.role !== "ADMIN") return new Response("Admins only", { status: 403 });

  const members = await db.user.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { laptops: { where: { status: "ACTIVE" } } } } },
  });
  const totals = await Promise.all(members.map((m) => getTotals(m.id)));

  const csv = toCsv(
    ["Name", "Email", "Role", "Status", "Country", "Contact", "Joined", "Can sign in", "Active laptops", "All-time income (USD)", "All-time expenses (USD)", "All-time net (USD)"],
    members.map((m, i) => [
      m.name,
      m.email,
      ROLE_LABELS[m.role as Role] ?? m.role,
      statusLabel(m.status),
      m.country,
      m.contact,
      toDateInput(m.joinedAt),
      m.canLogin ? "Yes" : "No",
      m._count.laptops,
      (totals[i]!.incomeCents / 100).toFixed(2),
      (totals[i]!.expenseCents / 100).toFixed(2),
      (totals[i]!.netCents / 100).toFixed(2),
    ]),
  );
  return csvResponse(csv, `members-${toDateInput(today())}.csv`);
}
