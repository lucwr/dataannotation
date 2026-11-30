"use client";

import { Loader2Icon } from "lucide-react";
import { login } from "@/actions/auth";
import { Field } from "@/components/field";
import { SlowServerHint, useActionForm } from "@/components/form-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LoginForm({ next }: { next?: string }) {
  const { state, pending, slow, formProps } = useActionForm(login);
  const e = state?.fieldErrors ?? {};
  return (
    <form noValidate {...formProps} className="grid gap-4">
      {next ? <input type="hidden" name="next" value={next} /> : null}
      {state?.error && !state.fieldErrors ? (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      <Field label="Email" htmlFor="email" error={e.email}>
        <Input id="email" name="email" type="email" autoComplete="email" autoFocus aria-invalid={!!e.email} />
      </Field>
      <Field label="Password" htmlFor="password" error={e.password}>
        <Input id="password" name="password" type="password" autoComplete="current-password" aria-invalid={!!e.password} />
      </Field>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? <Loader2Icon className="animate-spin" /> : null}
        Sign in
      </Button>
      <SlowServerHint show={slow} />
    </form>
  );
}
