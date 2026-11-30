"use client";

import { useState, type ReactNode } from "react";
import { FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/field";
import { OptionSelect } from "@/components/option-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveResource } from "@/actions/resources";
import { RESOURCE_KIND_LABELS, RESOURCE_KINDS, type ResourceKind } from "@/lib/constants";
import type { FormState } from "@/lib/forms";

const KIND_OPTIONS = RESOURCE_KINDS.map((k) => ({ value: k, label: RESOURCE_KIND_LABELS[k] }));

export type ResourceFormValues = {
  id: string;
  kind: ResourceKind;
  title: string;
  summary: string | null;
  body: string;
  url: string | null;
  pinned: boolean;
};

export function ResourceDialog({ trigger, resource }: { trigger: ReactNode; resource?: ResourceFormValues }) {
  return (
    <FormDialog
      trigger={trigger}
      title={resource ? "Edit resource" : "Add resource"}
      description="Visible to everyone on the team. Content supports Markdown."
      action={saveResource}
      submitLabel={resource ? "Save changes" : "Add resource"}
      className="sm:max-w-2xl"
    >
      {(state) => <ResourceFields state={state} resource={resource} />}
    </FormDialog>
  );
}

function ResourceFields({ state, resource }: { state: FormState; resource?: ResourceFormValues }) {
  const e = state?.fieldErrors ?? {};
  const [kind, setKind] = useState<ResourceKind>(resource?.kind ?? "GUIDE");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {resource ? <input type="hidden" name="id" value={resource.id} /> : null}
      <Field label="Type" htmlFor="r-kind" error={e.kind}>
        <OptionSelect id="r-kind" name="kind" options={KIND_OPTIONS} value={kind} onValueChange={(v) => setKind(v as ResourceKind)} />
      </Field>
      <Field label="Title" htmlFor="r-title" error={e.title}>
        <Input id="r-title" name="title" defaultValue={resource?.title} aria-invalid={!!e.title} autoFocus />
      </Field>
      <Field label="Short summary" htmlFor="r-summary" error={e.summary} className="sm:col-span-2" hint="Shown on the card">
        <Input id="r-summary" name="summary" defaultValue={resource?.summary ?? ""} />
      </Field>
      {kind === "LINK" ? (
        <Field label="Link" htmlFor="r-url" error={e.url} className="sm:col-span-2">
          <Input id="r-url" name="url" type="url" placeholder="https://" defaultValue={resource?.url ?? ""} aria-invalid={!!e.url} />
        </Field>
      ) : null}
      <Field
        label={kind === "PROMPT" ? "Prompt text" : kind === "LINK" ? "Notes (optional)" : "Content"}
        htmlFor="r-body"
        error={e.body}
        className="sm:col-span-2"
        hint={
          kind === "PROMPT"
            ? "Members get a Copy button for this text. Use [brackets] for parts they fill in."
            : "Markdown: ## heading, **bold**, - list, - [ ] checklist item, [link](https://…)"
        }
      >
        <Textarea
          id="r-body"
          name="body"
          rows={kind === "LINK" ? 3 : 12}
          className="font-mono text-xs"
          defaultValue={resource?.body ?? ""}
          aria-invalid={!!e.body}
        />
      </Field>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="pinned" defaultChecked={resource?.pinned} className="size-4 accent-primary" />
        Pin to the top of the library
      </label>
    </div>
  );
}
