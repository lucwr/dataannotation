import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRightIcon,
  ArrowRightLeftIcon,
  ClipboardCheckIcon,
  KeyRoundIcon,
  LaptopIcon,
  PencilIcon,
  PlusIcon,
  ReceiptTextIcon,
  Trash2Icon,
} from "lucide-react";
import { deleteMember } from "@/actions/members";
import { AssessmentDialog } from "@/components/assessment-dialog";
import { AssessmentTable } from "@/components/assessment-table";
import { ConfirmAction } from "@/components/confirm-action";
import { LaptopFormDialog } from "@/components/laptop-dialogs";
import { LaptopTable } from "@/components/laptop-table";
import { MemberFormDialog, ResetPasswordDialog, StatusDialog } from "@/components/member-dialogs";
import { PageSkeleton, StatCard } from "@/components/page";
import { SoftBadge, StatusBadge } from "@/components/status-badge";
import { TransactionDialog } from "@/components/transaction-dialog";
import { TransactionTable, transactionRowInclude } from "@/components/transaction-table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { canAccessMember, requireUser } from "@/lib/auth";
import { statusLabel } from "@/lib/constants";
import { addMonths, formatDate, startOfMonth, toDateInput, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { formatSignedUSD, formatUSD } from "@/lib/money";
import { getMemberOptions, getTotals, withRentStatus } from "@/lib/queries";
import { initials } from "@/lib/utils";

export const metadata: Metadata = { title: "Member" };

export default function MemberPage({ params }: PageProps<"/members/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Member params={params} />
    </Suspense>
  );
}

async function Member({ params }: Pick<PageProps<"/members/[id]">, "params">) {
  const me = await requireUser();
  const { id } = await params;
  if (!canAccessMember(me, id)) notFound();

  const admin = me.role === "ADMIN";
  const self = me.id === id;
  const now = today();
  const todayInput = toDateInput(now);
  const monthStart = startOfMonth(now);

  const member = await db.user.findUnique({
    where: { id },
    include: {
      laptops: { orderBy: [{ status: "asc" }, { startDate: "desc" }], include: { user: { select: { id: true, name: true } } } },
      statusChanges: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: { changedBy: { select: { name: true } } },
      },
    },
  });
  if (!member) notFound();

  const [totals, monthIncome, recent, assessments, memberOptions, laptops] = await Promise.all([
    getTotals(id),
    db.transaction.aggregate({
      where: { userId: id, type: "INCOME", occurredAt: { gte: monthStart, lt: addMonths(monthStart, 1) } },
      _sum: { amountCents: true },
    }),
    db.transaction.findMany({
      where: { userId: id },
      orderBy: [{ occurredAt: "desc" }, { createdAt: "desc" }],
      take: 10,
      include: transactionRowInclude,
    }),
    db.assessment.findMany({
      where: { userId: id },
      orderBy: [{ takenAt: "desc" }, { createdAt: "desc" }],
      include: { user: { select: { id: true, name: true } } },
    }),
    admin ? getMemberOptions() : Promise.resolve(undefined),
    withRentStatus(member.laptops, now),
  ]);
  const laptopOptions = member.laptops.map((l) => ({ id: l.id, name: l.name, userId: l.userId }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar className="size-12">
            <AvatarFallback>{initials(member.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-xl font-semibold tracking-tight md:text-2xl">{member.name}</h1>
              <StatusBadge status={member.status} />
              {member.role === "ADMIN" ? <SoftBadge>Admin</SoftBadge> : null}
              {!member.canLogin ? <SoftBadge tone="bad">Sign-in disabled</SoftBadge> : null}
            </div>
            <p className="truncate text-sm text-muted-foreground">
              {member.email}
              {member.country ? ` · ${member.country}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {admin ? (
            <>
              <StatusDialog
                memberId={member.id}
                currentStatus={member.status}
                trigger={
                  <Button>
                    <ArrowRightLeftIcon />
                    Change status
                  </Button>
                }
              />
              <MemberFormDialog
                today={todayInput}
                member={{
                  id: member.id,
                  name: member.name,
                  email: member.email,
                  role: member.role,
                  country: member.country,
                  contact: member.contact,
                  notes: member.notes,
                  joinedAt: toDateInput(member.joinedAt),
                  canLogin: member.canLogin,
                }}
                trigger={
                  <Button variant="outline">
                    <PencilIcon />
                    Edit
                  </Button>
                }
              />
              {!self ? (
                <>
                  <ResetPasswordDialog
                    memberId={member.id}
                    name={member.name}
                    trigger={
                      <Button variant="outline">
                        <KeyRoundIcon />
                        Reset password
                      </Button>
                    }
                  />
                  <ConfirmAction
                    title={`Delete ${member.name}?`}
                    description="This permanently deletes the member with all of their laptops and transactions. To keep their history, set their status to Inactive and turn off sign-in instead."
                    confirmLabel="Delete member"
                    action={deleteMember.bind(null, member.id)}
                    trigger={
                      <Button variant="destructive">
                        <Trash2Icon />
                        Delete
                      </Button>
                    }
                  />
                </>
              ) : null}
            </>
          ) : (
            <Button asChild variant="outline">
              <Link href="/account">Account settings</Link>
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Income this month" value={formatUSD(monthIncome._sum.amountCents ?? 0)} />
        <StatCard label="All-time income" value={formatUSD(totals.incomeCents)} />
        <StatCard label="All-time expenses" value={formatUSD(totals.expenseCents)} />
        <StatCard label="All-time net" value={formatSignedUSD(totals.netCents)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Assessments */}
          <Card>
            <CardHeader>
              <CardTitle>Assessments</CardTitle>
              <CardDescription>Attempts and results, private to {self ? "you" : "this member"} and the admins</CardDescription>
              <CardAction>
                <AssessmentDialog
                  today={todayInput}
                  members={memberOptions}
                  defaultUserId={member.id}
                  trigger={
                    <Button variant="outline" size="sm">
                      <PlusIcon />
                      Record
                    </Button>
                  }
                />
              </CardAction>
            </CardHeader>
            <CardContent className="px-0">
              {assessments.length === 0 ? (
                <p className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                  <ClipboardCheckIcon className="size-4" /> No assessments recorded yet.
                </p>
              ) : (
                <AssessmentTable assessments={assessments} showMember={false} members={memberOptions} today={todayInput} />
              )}
            </CardContent>
          </Card>

          {/* Laptops */}
          <Card>
            <CardHeader>
              <CardTitle>Laptops</CardTitle>
              <CardDescription>Rented laptops and their monthly cost</CardDescription>
              <CardAction>
                <LaptopFormDialog
                  today={todayInput}
                  members={memberOptions}
                  defaultUserId={member.id}
                  trigger={
                    <Button variant="outline" size="sm">
                      <PlusIcon />
                      Add laptop
                    </Button>
                  }
                />
              </CardAction>
            </CardHeader>
            <CardContent className="px-0">
              {member.laptops.length === 0 ? (
                <p className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                  <LaptopIcon className="size-4" /> No laptops yet.
                </p>
              ) : (
                <LaptopTable laptops={laptops} showMember={false} members={memberOptions} now={now} />
              )}
            </CardContent>
          </Card>

          {/* Transactions */}
          <Card>
            <CardHeader>
              <CardTitle>Recent transactions</CardTitle>
              <CardDescription>Latest 10 entries</CardDescription>
              <CardAction className="flex gap-1">
                <TransactionDialog
                  today={todayInput}
                  members={memberOptions}
                  laptops={laptopOptions}
                  defaultUserId={member.id}
                  trigger={
                    <Button variant="outline" size="sm">
                      <PlusIcon />
                      Add
                    </Button>
                  }
                />
                <Button asChild variant="ghost" size="sm">
                  <Link href={admin ? `/transactions?member=${member.id}` : "/transactions"}>
                    All <ArrowRightIcon />
                  </Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="px-0">
              {recent.length === 0 ? (
                <p className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                  <ReceiptTextIcon className="size-4" /> No transactions yet.
                </p>
              ) : (
                <TransactionTable
                  transactions={recent}
                  showMember={false}
                  members={memberOptions}
                  laptops={laptopOptions}
                  today={todayInput}
                />
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          {/* Profile */}
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="truncate">{member.email}</dd>
                <dt className="text-muted-foreground">Contact</dt>
                <dd>{member.contact || "—"}</dd>
                <dt className="text-muted-foreground">Country</dt>
                <dd>{member.country || "—"}</dd>
                <dt className="text-muted-foreground">Joined</dt>
                <dd>{formatDate(member.joinedAt)}</dd>
              </dl>
              {member.notes ? (
                <p className="mt-4 rounded-lg bg-muted/60 p-3 text-sm whitespace-pre-wrap">{member.notes}</p>
              ) : null}
            </CardContent>
          </Card>

          {/* Status history */}
          <Card>
            <CardHeader>
              <CardTitle>Status history</CardTitle>
            </CardHeader>
            <CardContent>
              {member.statusChanges.length === 0 ? (
                <p className="text-sm text-muted-foreground">No changes recorded.</p>
              ) : (
                <ol className="relative grid gap-4 border-l pl-4">
                  {member.statusChanges.map((c) => (
                    <li key={c.id} className="relative">
                      <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full border-2 border-background bg-foreground/60" />
                      <div className="flex flex-wrap items-center gap-1.5 text-sm">
                        {c.fromStatus && c.fromStatus !== c.toStatus ? (
                          <>
                            <span className="text-muted-foreground">{statusLabel(c.fromStatus)}</span>
                            <ArrowRightIcon className="size-3 text-muted-foreground" />
                          </>
                        ) : null}
                        <StatusBadge status={c.toStatus} />
                      </div>
                      {c.note ? <p className="mt-1 text-sm">{c.note}</p> : null}
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatDate(c.createdAt)}
                        {c.changedBy ? ` · by ${c.changedBy.name}` : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
