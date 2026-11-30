"use client";

import { startTransition, useActionState, useEffect, useState, type ReactNode } from "react";
import { Loader2Icon } from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { FormState } from "@/lib/forms";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

/**
 * A dialog that hosts a Server Action form. The form mounts fresh each time the
 * dialog opens, closes itself and shows a toast when the action returns `ok`.
 */
export function FormDialog({
  trigger,
  title,
  description,
  action,
  submitLabel = "Save",
  destructive,
  className,
  children,
}: {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  action: Action;
  submitLabel?: string;
  destructive?: boolean;
  className?: string;
  children: (state: FormState) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={cn("max-h-[calc(100svh-2rem)] overflow-y-auto sm:max-w-lg", className)}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        {open ? (
          <ActionForm
            action={action}
            submitLabel={submitLabel}
            destructive={destructive}
            onDone={() => setOpen(false)}
          >
            {children}
          </ActionForm>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function ActionForm({
  action,
  submitLabel,
  destructive,
  onDone,
  children,
}: {
  action: Action;
  submitLabel: string;
  destructive?: boolean;
  onDone: () => void;
  children: (state: FormState) => ReactNode;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const slow = useSlowPending(pending);

  useEffect(() => {
    if (state?.ok) {
      toast.success(state.message ?? "Saved");
      onDone();
    }
    // Run once per new state object only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form
      noValidate
      className="grid gap-4"
      // `action` makes the form POST to the Server Action even before/without JavaScript.
      action={formAction}
      // With JavaScript, submit manually so React doesn't reset the fields when validation fails.
      onSubmit={submitWithoutReset(formAction)}
    >
      {state?.error ? (
        <Alert variant="destructive">
          <AlertDescription>{state.error}</AlertDescription>
        </Alert>
      ) : null}
      {children(state)}
      <SlowServerHint show={slow} />
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={pending} variant={destructive ? "destructive" : "default"}>
          {pending ? <Loader2Icon className="animate-spin" /> : null}
          {submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** True once a submission has been pending for longer than `ms` (the server isn't answering). */
export function useSlowPending(pending: boolean, ms = 15000) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setSlow(true), ms);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [pending, ms]);
  return slow;
}

export function SlowServerHint({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p className="text-xs text-muted-foreground" role="status">
      The server hasn&apos;t answered yet. Check that the terminal running the app is still open and shows no
      errors, then try again.
    </p>
  );
}

/** Submit handler that dispatches the action itself, so React doesn't auto-reset the fields. */
function submitWithoutReset(formAction: (formData: FormData) => void) {
  return (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  };
}

/**
 * For standalone (non-dialog) action forms. Spread `formProps` onto the <form>:
 * it posts to the Server Action even before JavaScript loads (so typed values never
 * end up in the URL), and once hydrated it submits without React's automatic field
 * reset. `onSuccess` runs once per successful result.
 */
export function useActionForm(action: Action, onSuccess?: (form: HTMLFormElement) => void) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  useEffect(() => {
    if (state?.ok) {
      if (state.message) toast.success(state.message);
      if (form) onSuccess?.(form);
    }
    // Run once per new state object only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  const slow = useSlowPending(pending);
  const submit = submitWithoutReset(formAction);
  const formProps = {
    action: formAction,
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => {
      setForm(event.currentTarget);
      submit(event);
    },
  };
  return { state, pending, slow, formProps };
}
