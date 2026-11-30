import Link from "next/link";
import { PencilIcon, Trash2Icon } from "lucide-react";
import { deleteAssessment } from "@/actions/assessments";
import { AssessmentDialog } from "@/components/assessment-dialog";
import { ConfirmAction } from "@/components/confirm-action";
import { IconButton } from "@/components/icon-button";
import type { Option } from "@/components/option-select";
import { SoftBadge } from "@/components/status-badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ASSESSMENT_RESULT_META,
  assessmentTypeLabel,
  type AssessmentResult,
  type AssessmentType,
} from "@/lib/constants";
import { formatDate, toDateInput } from "@/lib/dates";

export type AssessmentRow = {
  id: string;
  userId: string;
  type: string;
  title: string;
  takenAt: Date;
  result: string;
  resultAt: Date | null;
  notes: string | null;
  user: { id: string; name: string };
};

export function ResultBadge({ result }: { result: string }) {
  const meta = ASSESSMENT_RESULT_META[result as AssessmentResult] ?? { label: result, tone: "progress" as const };
  return <SoftBadge tone={meta.tone}>{meta.label}</SoftBadge>;
}

export function AssessmentTable({
  assessments,
  showMember,
  members,
  today,
}: {
  assessments: AssessmentRow[];
  showMember: boolean;
  members?: Option[];
  today: string;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4">Taken</TableHead>
          {showMember ? <TableHead>Member</TableHead> : null}
          <TableHead>Assessment</TableHead>
          <TableHead>Result</TableHead>
          <TableHead className="hidden lg:table-cell">Notes</TableHead>
          <TableHead className="pr-4 text-right">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {assessments.map((a) => (
          <TableRow key={a.id}>
            <TableCell className="pl-4 whitespace-nowrap tabular-nums">{formatDate(a.takenAt)}</TableCell>
            {showMember ? (
              <TableCell>
                <Link href={`/members/${a.user.id}`} className="hover:underline">
                  {a.user.name}
                </Link>
              </TableCell>
            ) : null}
            <TableCell>
              <p className="font-medium">{a.title}</p>
              <p className="text-xs text-muted-foreground">{assessmentTypeLabel(a.type)}</p>
            </TableCell>
            <TableCell>
              <ResultBadge result={a.result} />
              {a.resultAt ? <p className="mt-0.5 text-xs text-muted-foreground">{formatDate(a.resultAt)}</p> : null}
            </TableCell>
            <TableCell className="hidden max-w-80 lg:table-cell">
              <p className="line-clamp-2 text-sm whitespace-pre-line text-muted-foreground">{a.notes || "—"}</p>
            </TableCell>
            <TableCell className="pr-4">
              <div className="flex justify-end gap-1">
                <AssessmentDialog
                  today={today}
                  members={members}
                  assessment={{
                    id: a.id,
                    userId: a.userId,
                    type: a.type as AssessmentType,
                    title: a.title,
                    takenAt: toDateInput(a.takenAt),
                    result: a.result as AssessmentResult,
                    resultAt: a.resultAt ? toDateInput(a.resultAt) : null,
                    notes: a.notes,
                  }}
                  trigger={
                    <IconButton label="Edit assessment">
                      <PencilIcon />
                    </IconButton>
                  }
                />
                <ConfirmAction
                  title="Delete this assessment?"
                  description={`${a.title} taken on ${formatDate(a.takenAt)}. This can't be undone.`}
                  action={deleteAssessment.bind(null, a.id)}
                  trigger={
                    <IconButton label="Delete assessment">
                      <Trash2Icon />
                    </IconButton>
                  }
                />
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
