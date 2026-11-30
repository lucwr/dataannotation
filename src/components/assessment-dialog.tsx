"use client";

import { useState, type ReactNode } from "react";
import { FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/field";
import { OptionSelect, type Option } from "@/components/option-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveAssessment } from "@/actions/assessments";
import {
  ASSESSMENT_RESULT_META,
  ASSESSMENT_RESULTS,
  ASSESSMENT_TYPE_LABELS,
  ASSESSMENT_TYPES,
  type AssessmentResult,
  type AssessmentType,
} from "@/lib/constants";
import type { FormState } from "@/lib/forms";

const TYPE_OPTIONS = ASSESSMENT_TYPES.map((t) => ({ value: t, label: ASSESSMENT_TYPE_LABELS[t] }));
const RESULT_OPTIONS = ASSESSMENT_RESULTS.map((r) => ({ value: r, label: ASSESSMENT_RESULT_META[r].label }));

export type AssessmentFormValues = {
  id: string;
  userId: string;
  type: AssessmentType;
  title: string;
  takenAt: string;
  result: AssessmentResult;
  resultAt: string | null;
  notes: string | null;
};

export function AssessmentDialog({
  trigger,
  assessment,
  members,
  defaultUserId,
  today,
}: {
  trigger: ReactNode;
  /** Omit to record a new attempt. */
  assessment?: AssessmentFormValues;
  /** Admins pick the member; omit for members (always themselves). */
  members?: Option[];
  defaultUserId?: string;
  today: string;
}) {
  return (
    <FormDialog
      trigger={trigger}
      title={assessment ? "Edit assessment" : "Record an assessment"}
      description="Track the attempt and its result. Notes are visible only to this member and admins."
      action={saveAssessment}
      submitLabel={assessment ? "Save changes" : "Save assessment"}
    >
      {(state) => (
        <AssessmentFields state={state} assessment={assessment} members={members} defaultUserId={defaultUserId} today={today} />
      )}
    </FormDialog>
  );
}

function AssessmentFields({
  state,
  assessment,
  members,
  defaultUserId,
  today,
}: {
  state: FormState;
  assessment?: AssessmentFormValues;
  members?: Option[];
  defaultUserId?: string;
  today: string;
}) {
  const e = state?.fieldErrors ?? {};
  const [type, setType] = useState<AssessmentType>(assessment?.type ?? "STARTER");
  const [title, setTitle] = useState(assessment?.title ?? ASSESSMENT_TYPE_LABELS.STARTER);
  const [titleTouched, setTitleTouched] = useState(Boolean(assessment));
  const [result, setResult] = useState<AssessmentResult>(assessment?.result ?? "PENDING");

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {assessment ? <input type="hidden" name="id" value={assessment.id} /> : null}
      {members ? (
        <Field label="Member" htmlFor="a-user" error={e.userId} className="sm:col-span-2">
          <OptionSelect
            id="a-user"
            name="userId"
            options={members}
            defaultValue={assessment?.userId ?? defaultUserId}
            placeholder="Choose a member"
            invalid={!!e.userId}
          />
        </Field>
      ) : null}
      <Field label="Type" htmlFor="a-type" error={e.type}>
        <OptionSelect
          id="a-type"
          name="type"
          options={TYPE_OPTIONS}
          value={type}
          onValueChange={(v) => {
            setType(v as AssessmentType);
            if (!titleTouched) setTitle(ASSESSMENT_TYPE_LABELS[v as AssessmentType]);
          }}
        />
      </Field>
      <Field label="Title" htmlFor="a-title" error={e.title} hint="e.g. Coding assessment (Python)">
        <Input
          id="a-title"
          name="title"
          value={title}
          onChange={(ev) => {
            setTitle(ev.target.value);
            setTitleTouched(true);
          }}
          aria-invalid={!!e.title}
        />
      </Field>
      <Field label="Date taken" htmlFor="a-taken" error={e.takenAt}>
        <Input id="a-taken" name="takenAt" type="date" defaultValue={assessment?.takenAt ?? today} aria-invalid={!!e.takenAt} />
      </Field>
      <Field label="Result" htmlFor="a-result" error={e.result}>
        <OptionSelect
          id="a-result"
          name="result"
          options={RESULT_OPTIONS}
          value={result}
          onValueChange={(v) => setResult(v as AssessmentResult)}
        />
      </Field>
      {result !== "PENDING" ? (
        <Field label="Result date" htmlFor="a-result-at" error={e.resultAt} hint="When you heard back">
          <Input
            id="a-result-at"
            name="resultAt"
            type="date"
            defaultValue={assessment?.resultAt ?? today}
            aria-invalid={!!e.resultAt}
          />
        </Field>
      ) : null}
      <Field
        label="Notes"
        htmlFor="a-notes"
        error={e.notes}
        className="sm:col-span-2"
        hint="Your own reflections: preparation, what went well, what to improve. Don't paste task content."
      >
        <Textarea id="a-notes" name="notes" rows={5} defaultValue={assessment?.notes ?? ""} />
      </Field>
    </div>
  );
}
