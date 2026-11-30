"use client";

import { useState, useTransition, type ReactNode } from "react";
import { PaperclipIcon } from "lucide-react";
import { toast } from "sonner";
import { FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/field";
import { OptionSelect, type Option } from "@/components/option-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { deleteAttachment, saveTransaction } from "@/actions/transactions";
import { CATEGORIES, type TransactionType } from "@/lib/constants";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

export type TransactionFormValues = {
  id: string;
  userId: string;
  type: TransactionType;
  category: string;
  amount: string;
  occurredAt: string;
  description: string | null;
  laptopId: string | null;
  attachments: { id: string; fileName: string }[];
};

export type LaptopOption = { id: string; name: string; userId: string };

export function TransactionDialog({
  trigger,
  transaction,
  members,
  laptops,
  defaultUserId,
  defaultType = "INCOME",
  today,
}: {
  trigger: ReactNode;
  /** Omit to add a new transaction. */
  transaction?: TransactionFormValues;
  /** Admins pick the member; omit for members (always themselves). */
  members?: Option[];
  laptops: LaptopOption[];
  defaultUserId?: string;
  defaultType?: TransactionType;
  today: string;
}) {
  return (
    <FormDialog
      trigger={trigger}
      title={transaction ? "Edit transaction" : "Add transaction"}
      description="Amounts are in USD."
      action={saveTransaction}
      submitLabel={transaction ? "Save changes" : "Add transaction"}
    >
      {(state) => (
        <TransactionFields
          state={state}
          transaction={transaction}
          members={members}
          laptops={laptops}
          defaultUserId={defaultUserId}
          defaultType={defaultType}
          today={today}
        />
      )}
    </FormDialog>
  );
}

function TransactionFields({
  state,
  transaction,
  members,
  laptops,
  defaultUserId,
  defaultType,
  today,
}: {
  state: FormState;
  transaction?: TransactionFormValues;
  members?: Option[];
  laptops: LaptopOption[];
  defaultUserId?: string;
  defaultType: TransactionType;
  today: string;
}) {
  const e = state?.fieldErrors ?? {};
  const [type, setType] = useState<TransactionType>(transaction?.type ?? defaultType);
  const [userId, setUserId] = useState(transaction?.userId ?? defaultUserId ?? "");

  const categoryOptions = CATEGORIES.filter((c) => c.type === type).map((c) => ({ value: c.value, label: c.label }));
  const defaultCategory =
    transaction && transaction.type === type ? transaction.category : categoryOptions[0]?.value;

  const memberLaptops = laptops.filter((l) => !members || l.userId === userId);
  const laptopOptions = [{ value: "none", label: "None" }, ...memberLaptops.map((l) => ({ value: l.id, label: l.name }))];
  const defaultLaptop =
    transaction?.laptopId && memberLaptops.some((l) => l.id === transaction.laptopId) ? transaction.laptopId : "none";

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {transaction ? <input type="hidden" name="id" value={transaction.id} /> : null}
      <input type="hidden" name="type" value={type} />

      <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1 sm:col-span-2" role="radiogroup" aria-label="Type">
        {(["INCOME", "EXPENSE"] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="radio"
            aria-checked={type === t}
            onClick={() => setType(t)}
            className={cn(
              "h-7 rounded-md text-sm font-medium text-muted-foreground transition-colors",
              type === t && "bg-background text-foreground shadow-sm",
            )}
          >
            {t === "INCOME" ? "Income" : "Expense"}
          </button>
        ))}
      </div>

      {members ? (
        <Field label="Member" htmlFor="t-user" error={e.userId} className="sm:col-span-2">
          <OptionSelect
            id="t-user"
            name="userId"
            options={members}
            value={userId}
            onValueChange={setUserId}
            placeholder="Choose a member"
            invalid={!!e.userId}
          />
        </Field>
      ) : null}

      <Field label="Category" htmlFor="t-category" error={e.category}>
        <OptionSelect key={type} id="t-category" name="category" options={categoryOptions} defaultValue={defaultCategory} />
      </Field>
      <Field label="Amount (USD)" htmlFor="t-amount" error={e.amount}>
        <Input
          id="t-amount"
          name="amount"
          inputMode="decimal"
          placeholder="0.00"
          defaultValue={transaction?.amount}
          aria-invalid={!!e.amount}
          autoFocus
        />
      </Field>
      <Field label="Date" htmlFor="t-date" error={e.occurredAt}>
        <Input
          id="t-date"
          name="occurredAt"
          type="date"
          defaultValue={transaction?.occurredAt ?? today}
          aria-invalid={!!e.occurredAt}
        />
      </Field>
      <Field label="Laptop" htmlFor="t-laptop" error={e.laptopId} hint="Optional link to a rented laptop">
        <OptionSelect key={userId} id="t-laptop" name="laptopId" options={laptopOptions} defaultValue={defaultLaptop} />
      </Field>
      <Field label="Description" htmlFor="t-desc" error={e.description} className="sm:col-span-2">
        <Input
          id="t-desc"
          name="description"
          defaultValue={transaction?.description ?? ""}
          placeholder={type === "INCOME" ? "e.g. Weekly payout" : "e.g. Internet bill"}
        />
      </Field>
      {transaction?.attachments.length ? (
        <div className="grid gap-1.5 sm:col-span-2">
          <span className="text-sm font-medium">Receipts</span>
          <ReceiptList attachments={transaction.attachments} />
        </div>
      ) : null}
      <Field
        label={transaction?.attachments.length ? "Add another receipt" : "Receipt (optional)"}
        htmlFor="t-receipt"
        error={e.receipt}
        className="sm:col-span-2"
        hint="JPG, PNG, WebP or PDF, up to 5 MB"
      >
        <Input
          id="t-receipt"
          name="receipt"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          aria-invalid={!!e.receipt}
          className="h-auto py-1.5 file:mr-3"
        />
      </Field>
    </div>
  );
}

function ReceiptList({ attachments }: { attachments: { id: string; fileName: string }[] }) {
  const [pending, startTransition] = useTransition();
  return (
    <ul className="grid gap-1">
      {attachments.map((a) => (
        <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-sm">
          <a
            href={`/api/receipts/${a.id}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-w-0 items-center gap-2 hover:underline"
          >
            <PaperclipIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="truncate">{a.fileName}</span>
          </a>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await deleteAttachment(a.id);
                if (result?.error) toast.error(result.error);
                else toast.success(result?.message ?? "Receipt removed.");
              })
            }
          >
            Remove
          </Button>
        </li>
      ))}
    </ul>
  );
}
