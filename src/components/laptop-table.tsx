import Link from "next/link";
import { PencilIcon, ReceiptIcon, Trash2Icon } from "lucide-react";
import { deleteLaptop } from "@/actions/laptops";
import { ConfirmAction } from "@/components/confirm-action";
import { IconButton } from "@/components/icon-button";
import { LaptopFormDialog, LaptopPaymentDialog } from "@/components/laptop-dialogs";
import type { Option } from "@/components/option-select";
import { SoftBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { RentBadge } from "@/components/rent-badge";
import { LAPTOP_STATUS_LABELS, type LaptopStatus } from "@/lib/constants";
import { formatDate, toDateInput } from "@/lib/dates";
import { centsToInput, formatUSD } from "@/lib/money";
import type { RentStatus } from "@/lib/rent";

export type LaptopRow = {
  id: string;
  name: string;
  provider: string;
  monthlyCostCents: number;
  billingDay: number | null;
  startDate: Date;
  endDate: Date | null;
  status: string;
  notes: string | null;
  userId: string;
  user: { id: string; name: string };
  /** This month's rent status (see withRentStatus in src/lib/queries.ts). */
  rent: RentStatus;
};

export function LaptopTable({
  laptops,
  showMember,
  members,
  now,
}: {
  laptops: LaptopRow[];
  showMember: boolean;
  /** Admin member options for the edit dialog; omit for members. */
  members?: Option[];
  now: Date;
}) {
  const today = toDateInput(now);
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4">Laptop</TableHead>
          {showMember ? <TableHead>Member</TableHead> : null}
          <TableHead className="text-right">Monthly</TableHead>
          <TableHead className="hidden md:table-cell">This month</TableHead>
          <TableHead className="hidden lg:table-cell">Period</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="pr-4 text-right">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {laptops.map((l) => {
          const active = l.status === "ACTIVE";
          return (
            <TableRow key={l.id}>
              <TableCell className="pl-4">
                <p className="font-medium">{l.name}</p>
                <p className="text-xs text-muted-foreground">{l.provider}</p>
              </TableCell>
              {showMember ? (
                <TableCell>
                  <Link href={`/members/${l.user.id}`} className="hover:underline">
                    {l.user.name}
                  </Link>
                </TableCell>
              ) : null}
              <TableCell className="text-right tabular-nums">{formatUSD(l.monthlyCostCents)}</TableCell>
              <TableCell className="hidden md:table-cell">
                <RentBadge rent={l.rent} />
              </TableCell>
              <TableCell className="hidden text-muted-foreground lg:table-cell">
                {formatDate(l.startDate)} – {l.endDate ? formatDate(l.endDate) : "now"}
              </TableCell>
              <TableCell>
                <SoftBadge tone={active ? "good" : "muted"}>
                  {LAPTOP_STATUS_LABELS[l.status as LaptopStatus] ?? l.status}
                </SoftBadge>
              </TableCell>
              <TableCell className="pr-4">
                <div className="flex justify-end gap-1">
                  <LaptopPaymentDialog
                    laptopId={l.id}
                    laptopName={l.name}
                    defaultAmount={centsToInput(l.monthlyCostCents)}
                    today={today}
                    trigger={
                      <Button variant="outline" size="sm">
                        <ReceiptIcon />
                        <span className="hidden sm:inline">Record payment</span>
                      </Button>
                    }
                  />
                  <LaptopFormDialog
                    today={today}
                    members={members}
                    laptop={{
                      id: l.id,
                      userId: l.userId,
                      name: l.name,
                      provider: l.provider,
                      monthlyCost: centsToInput(l.monthlyCostCents),
                      billingDay: l.billingDay,
                      startDate: toDateInput(l.startDate),
                      endDate: l.endDate ? toDateInput(l.endDate) : null,
                      status: l.status,
                      notes: l.notes,
                    }}
                    trigger={
                      <IconButton label="Edit laptop">
                        <PencilIcon />
                      </IconButton>
                    }
                  />
                  <ConfirmAction
                    title={`Delete ${l.name}?`}
                    description="The laptop is removed. Rental payments already recorded stay in Transactions."
                    action={deleteLaptop.bind(null, l.id)}
                    trigger={
                      <IconButton label="Delete laptop">
                        <Trash2Icon />
                      </IconButton>
                    }
                  />
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}
