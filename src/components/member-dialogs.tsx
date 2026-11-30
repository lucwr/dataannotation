"use client";

import type { ReactNode } from "react";
import { FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/field";
import { OptionSelect } from "@/components/option-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  changeMemberStatus,
  createMember,
  resetMemberPassword,
  updateMember,
} from "@/actions/members";
import { MEMBER_STATUSES, ROLE_LABELS, ROLES, STATUS_META } from "@/lib/constants";

const STATUS_OPTIONS = MEMBER_STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label }));
const ROLE_OPTIONS = ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] }));

export type MemberFormValues = {
  id: string;
  name: string;
  email: string;
  role: string;
  country: string | null;
  contact: string | null;
  notes: string | null;
  joinedAt: string;
  canLogin: boolean;
};

export function MemberFormDialog({
  trigger,
  member,
  today,
}: {
  trigger: ReactNode;
  /** Omit to create a new member. */
  member?: MemberFormValues;
  today: string;
}) {
  const editing = Boolean(member);
  return (
    <FormDialog
      trigger={trigger}
      title={editing ? "Edit member" : "Add member"}
      description={
        editing
          ? "Update profile details. Pipeline status is changed separately."
          : "They'll sign in with this email and the initial password you set here."
      }
      action={editing ? updateMember : createMember}
      submitLabel={editing ? "Save changes" : "Add member"}
    >
      {(state) => {
        const e = state?.fieldErrors ?? {};
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            {member ? <input type="hidden" name="id" value={member.id} /> : null}
            <Field label="Full name" htmlFor="m-name" error={e.name}>
              <Input id="m-name" name="name" defaultValue={member?.name} aria-invalid={!!e.name} autoFocus />
            </Field>
            <Field label="Email" htmlFor="m-email" error={e.email}>
              <Input
                id="m-email"
                name="email"
                type="email"
                autoComplete="off"
                defaultValue={member?.email}
                aria-invalid={!!e.email}
              />
            </Field>
            {!editing ? (
              <>
                <Field label="Initial password" htmlFor="m-password" error={e.password} hint="At least 8 characters">
                  <Input
                    id="m-password"
                    name="password"
                    type="text"
                    autoComplete="new-password"
                    aria-invalid={!!e.password}
                  />
                </Field>
                <Field label="Pipeline status" htmlFor="m-status" error={e.status}>
                  <OptionSelect id="m-status" name="status" options={STATUS_OPTIONS} defaultValue="CANDIDATE" />
                </Field>
              </>
            ) : null}
            <Field label="Role" htmlFor="m-role" error={e.role} hint="Admins can see and manage everyone">
              <OptionSelect id="m-role" name="role" options={ROLE_OPTIONS} defaultValue={member?.role ?? "MEMBER"} />
            </Field>
            <Field label="Joined" htmlFor="m-joined" error={e.joinedAt}>
              <Input
                id="m-joined"
                name="joinedAt"
                type="date"
                defaultValue={member?.joinedAt ?? today}
                aria-invalid={!!e.joinedAt}
              />
            </Field>
            <Field label="Country" htmlFor="m-country" error={e.country}>
              <Input id="m-country" name="country" defaultValue={member?.country ?? ""} />
            </Field>
            <Field label="Contact" htmlFor="m-contact" error={e.contact} hint="Phone, Telegram, etc.">
              <Input id="m-contact" name="contact" defaultValue={member?.contact ?? ""} />
            </Field>
            <Field label="Notes" htmlFor="m-notes" error={e.notes} className="sm:col-span-2">
              <Textarea id="m-notes" name="notes" rows={3} defaultValue={member?.notes ?? ""} />
            </Field>
            {member ? (
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  name="canLogin"
                  defaultChecked={member.canLogin}
                  className="size-4 accent-primary"
                />
                Can sign in
                <span className="text-muted-foreground">(unchecking signs them out everywhere)</span>
              </label>
            ) : null}
          </div>
        );
      }}
    </FormDialog>
  );
}

export function StatusDialog({
  trigger,
  memberId,
  currentStatus,
}: {
  trigger: ReactNode;
  memberId: string;
  currentStatus: string;
}) {
  return (
    <FormDialog
      trigger={trigger}
      title="Change status"
      description="Moves the member along the pipeline. Every change is kept in their history."
      action={changeMemberStatus}
      submitLabel="Update status"
    >
      {(state) => {
        const e = state?.fieldErrors ?? {};
        return (
          <div className="grid gap-4">
            <input type="hidden" name="id" value={memberId} />
            <Field label="New status" htmlFor="s-status" error={e.status}>
              <OptionSelect id="s-status" name="status" options={STATUS_OPTIONS} defaultValue={currentStatus} />
            </Field>
            <Field label="Note" htmlFor="s-note" error={e.note} hint="Optional, e.g. the assessment date or result details">
              <Textarea id="s-note" name="note" rows={3} />
            </Field>
          </div>
        );
      }}
    </FormDialog>
  );
}

export function ResetPasswordDialog({ trigger, memberId, name }: { trigger: ReactNode; memberId: string; name: string }) {
  return (
    <FormDialog
      trigger={trigger}
      title="Reset password"
      description={`Set a new password for ${name}. They'll be signed out of every device.`}
      action={resetMemberPassword}
      submitLabel="Reset password"
    >
      {(state) => (
        <div className="grid gap-4">
          <input type="hidden" name="id" value={memberId} />
          <Field label="New password" htmlFor="r-password" error={state?.fieldErrors?.password} hint="At least 8 characters">
            <Input id="r-password" name="password" type="text" autoComplete="new-password" />
          </Field>
        </div>
      )}
    </FormDialog>
  );
}
