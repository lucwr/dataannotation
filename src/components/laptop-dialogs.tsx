"use client";

import type { ReactNode } from "react";
import { FormDialog } from "@/components/form-dialog";
import { Field } from "@/components/field";
import { OptionSelect, type Option } from "@/components/option-select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { recordLaptopPayment, saveLaptop } from "@/actions/laptops";
import { LAPTOP_STATUS_LABELS, LAPTOP_STATUSES } from "@/lib/constants";

const STATUS_OPTIONS = LAPTOP_STATUSES.map((s) => ({ value: s, label: LAPTOP_STATUS_LABELS[s] }));
const DAY_OPTIONS: Option[] = [
  { value: "none", label: "Not set" },
  ...Array.from({ length: 31 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })),
];

export type LaptopFormValues = {
  id: string;
  userId: string;
  name: string;
  provider: string;
  monthlyCost: string;
  billingDay: number | null;
  startDate: string;
  endDate: string | null;
  status: string;
  notes: string | null;
};

export function LaptopFormDialog({
  trigger,
  laptop,
  members,
  defaultUserId,
  today,
}: {
  trigger: ReactNode;
  /** Omit to add a new laptop. */
  laptop?: LaptopFormValues;
  /** Admins pick the member; omit for members (always themselves). */
  members?: Option[];
  defaultUserId?: string;
  today: string;
}) {
  const editing = Boolean(laptop);
  return (
    <FormDialog
      trigger={trigger}
      title={editing ? "Edit laptop" : "Add laptop"}
      description="A rented laptop and its monthly cost. The member pays the rental themselves."
      action={saveLaptop}
      submitLabel={editing ? "Save changes" : "Add laptop"}
    >
      {(state) => {
        const e = state?.fieldErrors ?? {};
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            {laptop ? <input type="hidden" name="id" value={laptop.id} /> : null}
            {members ? (
              <Field label="Member" htmlFor="l-user" error={e.userId} className="sm:col-span-2">
                <OptionSelect
                  id="l-user"
                  name="userId"
                  options={members}
                  defaultValue={laptop?.userId ?? defaultUserId}
                  placeholder="Choose a member"
                  invalid={!!e.userId}
                />
              </Field>
            ) : null}
            <Field label="Laptop name" htmlFor="l-name" error={e.name} hint="e.g. ThinkPad #2">
              <Input id="l-name" name="name" defaultValue={laptop?.name} aria-invalid={!!e.name} autoFocus />
            </Field>
            <Field label="Provider" htmlFor="l-provider" error={e.provider} hint="Company you rent it from">
              <Input id="l-provider" name="provider" defaultValue={laptop?.provider} aria-invalid={!!e.provider} />
            </Field>
            <Field label="Monthly cost (USD)" htmlFor="l-cost" error={e.monthlyCost}>
              <Input
                id="l-cost"
                name="monthlyCost"
                inputMode="decimal"
                placeholder="0.00"
                defaultValue={laptop?.monthlyCost}
                aria-invalid={!!e.monthlyCost}
              />
            </Field>
            <Field label="Billing day" htmlFor="l-day" error={e.billingDay} hint="Day of month the rent is due">
              <OptionSelect
                id="l-day"
                name="billingDay"
                options={DAY_OPTIONS}
                defaultValue={laptop?.billingDay ? String(laptop.billingDay) : "none"}
              />
            </Field>
            <Field label="Start date" htmlFor="l-start" error={e.startDate}>
              <Input
                id="l-start"
                name="startDate"
                type="date"
                defaultValue={laptop?.startDate ?? today}
                aria-invalid={!!e.startDate}
              />
            </Field>
            <Field label="End date" htmlFor="l-end" error={e.endDate} hint="Leave empty while renting">
              <Input
                id="l-end"
                name="endDate"
                type="date"
                defaultValue={laptop?.endDate ?? ""}
                aria-invalid={!!e.endDate}
              />
            </Field>
            <Field label="Status" htmlFor="l-status" error={e.status}>
              <OptionSelect id="l-status" name="status" options={STATUS_OPTIONS} defaultValue={laptop?.status ?? "ACTIVE"} />
            </Field>
            <Field label="Notes" htmlFor="l-notes" error={e.notes} className="sm:col-span-2">
              <Textarea id="l-notes" name="notes" rows={2} defaultValue={laptop?.notes ?? ""} />
            </Field>
          </div>
        );
      }}
    </FormDialog>
  );
}

export function LaptopPaymentDialog({
  trigger,
  laptopId,
  laptopName,
  defaultAmount,
  today,
}: {
  trigger: ReactNode;
  laptopId: string;
  laptopName: string;
  defaultAmount: string;
  today: string;
}) {
  return (
    <FormDialog
      trigger={trigger}
      title="Record rental payment"
      description={`Adds a laptop rental expense for ${laptopName} to the member's transactions.`}
      action={recordLaptopPayment}
      submitLabel="Record payment"
    >
      {(state) => {
        const e = state?.fieldErrors ?? {};
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <input type="hidden" name="laptopId" value={laptopId} />
            <Field label="Amount (USD)" htmlFor="p-amount" error={e.amount}>
              <Input
                id="p-amount"
                name="amount"
                inputMode="decimal"
                defaultValue={defaultAmount}
                aria-invalid={!!e.amount}
                autoFocus
              />
            </Field>
            <Field label="Date paid" htmlFor="p-date" error={e.occurredAt}>
              <Input id="p-date" name="occurredAt" type="date" defaultValue={today} aria-invalid={!!e.occurredAt} />
            </Field>
            <Field label="Description" htmlFor="p-desc" error={e.description} className="sm:col-span-2">
              <Input id="p-desc" name="description" placeholder={`Rental payment: ${laptopName}`} />
            </Field>
          </div>
        );
      }}
    </FormDialog>
  );
}
