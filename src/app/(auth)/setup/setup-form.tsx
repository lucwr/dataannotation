"use client";

import { Loader2Icon } from "lucide-react";
import { setupAdmin } from "@/actions/auth";
import { Field } from "@/components/field";
import { SlowServerHint, useActionForm } from "@/components/form-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function SetupForm() {
  const { state, pending, slow, formProps } = useActionForm(setupAdmin);
  const e = state?.fieldErrors ?? {};
  return (
    <form noValidate {...formProps} className="grid gap-4">
      {state?.error && !state.fieldErrors ? (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      <Field label="Your name" htmlFor="name" error={e.name}>
        <Input id="name" name="name" autoComplete="name" autoFocus aria-invalid={!!e.name} />
      </Field>
      <Field label="Email" htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="email" aria-invalid={!!e.email} />
      </Field>
      <Field label="Password" htmlFor="password" error={e.password} hint="At least 8 characters">
        <Input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!e.password} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" error={e.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" aria-invalid={!!e.confirm} />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? <Loader2Icon className="animate-spin" /> : null}
        Create admin account
      </Button>
      <SlowServerHint show={slow} />
    </form>
  );
}
