import { Suspense } from "react";
import type { Metadata } from "next";
import { ClipboardCheckIcon, PlusIcon } from "lucide-react";
import { AssessmentDialog } from "@/components/assessment-dialog";
import { AssessmentTable } from "@/components/assessment-table";
import { EmptyState, PageHeader, PageSkeleton, StatCard, TableCard } from "@/components/page";
import { ParamSelect } from "@/components/param-select";
import { Button } from "@/components/ui/button";
import type { Prisma } from "@/generated/prisma/client";
import { requireUser } from "@/lib/auth";
import {
  ASSESSMENT_RESULT_META,
  ASSESSMENT_RESULTS,
  ASSESSMENT_TYPE_LABELS,
  ASSESSMENT_TYPES,
  type AssessmentResult,
  type AssessmentType,
} from "@/lib/constants";
import { toDateInput, today } from "@/lib/dates";
import { db } from "@/lib/db";
import { getMemberOptions } from "@/lib/queries";

export const metadata: Metadata = { title: "Assessments" };

export default function AssessmentsPage({ searchParams }: PageProps<"/assessments">) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessments"
        description="Every assessment attempt and its result. Records are private to each member and the admins."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Assessments searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Assessments({ searchParams }: Pick<PageProps<"/assessments">, "searchParams">) {
  const me = await requireUser();
  const admin = me.role === "ADMIN";
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const result = ASSESSMENT_RESULTS.includes(str(sp.result) as AssessmentResult) ? (str(sp.result) as AssessmentResult) : undefined;
  const type = ASSESSMENT_TYPES.includes(str(sp.type) as AssessmentType) ? (str(sp.type) as AssessmentType) : undefined;
  const member = admin ? str(sp.member) : undefined;

  const current: Record<string, string> = {};
  if (result) current.result = result;
  if (type) current.type = type;
  if (member) current.member = member;

  const scope: Prisma.AssessmentWhereInput = { userId: admin ? member : me.id };
  const where: Prisma.AssessmentWhereInput = { ...scope, ...(result ? { result } : {}), ...(type ? { type } : {}) };

  const [rows, counts, memberOptions] = await Promise.all([
    db.assessment.findMany({
      where,
      orderBy: [{ takenAt: "desc" }, { createdAt: "desc" }],
      include: { user: { select: { id: true, name: true } } },
    }),
    db.assessment.groupBy({ by: ["result"], where: scope, _count: { _all: true } }),
    admin ? getMemberOptions() : Promise.resolve(undefined),
  ]);
  const count = (r: AssessmentResult) => counts.find((c) => c.result === r)?._count._all ?? 0;
  const decided = count("PASSED") + count("NOT_PASSED");
  const todayInput = toDateInput(today());

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Waiting for result" value={count("PENDING")} />
        <StatCard label="Passed" value={count("PASSED")} />
        <StatCard label="Not passed" value={count("NOT_PASSED")} />
        <StatCard
          label="Pass rate"
          value={decided ? `${Math.round((count("PASSED") / decided) * 100)}%` : "—"}
          detail={decided ? `of ${decided} with a result` : "No results yet"}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <ParamSelect
            param="result"
            label="Result"
            value={result ?? "all"}
            options={[{ value: "all", label: "All results" }, ...ASSESSMENT_RESULTS.map((r) => ({ value: r, label: ASSESSMENT_RESULT_META[r].label }))]}
            current={current}
          />
          <ParamSelect
            param="type"
            label="Type"
            value={type ?? "all"}
            options={[{ value: "all", label: "All types" }, ...ASSESSMENT_TYPES.map((t) => ({ value: t, label: ASSESSMENT_TYPE_LABELS[t] }))]}
            current={current}
          />
          {memberOptions ? (
            <ParamSelect
              param="member"
              label="Member"
              value={member ?? "all"}
              options={[{ value: "all", label: "All members" }, ...memberOptions]}
              current={current}
            />
          ) : null}
        </div>
        <AssessmentDialog
          today={todayInput}
          members={memberOptions}
          defaultUserId={member}
          trigger={
            <Button>
              <PlusIcon />
              Record assessment
            </Button>
          }
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheckIcon />}
          title="No assessments here"
          description={
            Object.keys(current).length
              ? "Nothing matches these filters."
              : "Record each assessment when it's taken, then update the result when it comes in."
          }
        />
      ) : (
        <TableCard>
          <AssessmentTable assessments={rows} showMember={admin} members={memberOptions} today={todayInput} />
        </TableCard>
      )}
    </div>
  );
}
