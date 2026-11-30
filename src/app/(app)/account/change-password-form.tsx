"use client";

import { Loader2Icon } from "lucide-react";
import { changeOwnPassword } from "@/actions/auth";
import { Field } from "@/components/field";
import { SlowServerHint, useActionForm } from "@/components/form-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ChangePasswordForm() {
  const { state, pending, slow, formProps } = useActionForm(changeOwnPassword, (form) => form.reset());
  const e = state?.fieldErrors ?? {};
  return (
    <form noValidate {...formProps} className="grid gap-4">
      {state?.error && !state.fieldErrors ? (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      <Field label="Current password" htmlFor="current" error={e.current}>
        <Input id="current" name="current" type="password" autoComplete="current-password" aria-invalid={!!e.current} />
      </Field>
      <Field label="New password" htmlFor="password" error={e.password} hint="At least 8 characters">
        <Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!e.password} />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={e.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" aria-invalid={!!e.confirm} />
      </Field>
      <Button type="submit" disabled={pending} className="justify-self-start">
        {pending ? <Loader2Icon className="animate-spin" /> : null}
        Update password
      </Button>
      <SlowServerHint show={slow} />
    </form>
  );
}
