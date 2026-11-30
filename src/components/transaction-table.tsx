import Link from "next/link";
import { PaperclipIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { deleteTransaction } from "@/actions/transactions";
import { ConfirmAction } from "@/components/confirm-action";
import { IconButton } from "@/components/icon-button";
import type { Option } from "@/components/option-select";
import { SoftBadge } from "@/components/status-badge";
import { TransactionDialog, type LaptopOption } from "@/components/transaction-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { categoryLabel, type TransactionType } from "@/lib/constants";
import { formatDate, toDateInput } from "@/lib/dates";
import { centsToInput, formatSignedUSD } from "@/lib/money";

export type TransactionRow = {
  id: string;
  type: string;
  category: string;
  amountCents: number;
  occurredAt: Date;
  description: string | null;
  userId: string;
  laptopId: string | null;
  user: { id: string; name: string };
  laptop: { id: string; name: string } | null;
  attachments: { id: string; fileName: string }[];
};

/** Prisma `include` that matches TransactionRow. */
export const transactionRowInclude = {
  user: { select: { id: true, name: true } },
  laptop: { select: { id: true, name: true } },
  attachments: { select: { id: true, fileName: true }, orderBy: { createdAt: "asc" } },
} as const;

export function TransactionTable({
  transactions,
  showMember,
  members,
  laptops,
  today,
}: {
  transactions: TransactionRow[];
  showMember: boolean;
  /** Admin member options for the edit dialog; omit for members. */
  members?: Option[];
  laptops: LaptopOption[];
  today: string;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="pl-4">Date</TableHead>
          {showMember ? <TableHead>Member</TableHead> : null}
          <TableHead>Category</TableHead>
          <TableHead className="hidden md:table-cell">Description</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="pr-4 text-right">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((t) => {
          const income = t.type === "INCOME";
          return (
            <TableRow key={t.id}>
              <TableCell className="pl-4 whitespace-nowrap tabular-nums">{formatDate(t.occurredAt)}</TableCell>
              {showMember ? (
                <TableCell>
                  <Link href={`/members/${t.user.id}`} className="hover:underline">
                    {t.user.name}
                  </Link>
                </TableCell>
              ) : null}
              <TableCell>
                <SoftBadge tone={income ? "good" : "neutral"}>{categoryLabel(t.category)}</SoftBadge>
              </TableCell>
              <TableCell className="hidden max-w-72 md:table-cell">
                <p className="truncate">{t.description || <span className="text-muted-foreground">—</span>}</p>
                {t.laptop ? <p className="truncate text-xs text-muted-foreground">Laptop: {t.laptop.name}</p> : null}
                {t.attachments.length ? (
                  <div className="mt-0.5 flex flex-wrap gap-x-2">
                    {t.attachments.map((a) => (
                      <a
                        key={a.id}
                        href={`/api/receipts/${a.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-44 items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                      >
                        <PaperclipIcon className="size-3 shrink-0" aria-hidden />
                        <span className="truncate">{a.fileName}</span>
                      </a>
                    ))}
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="text-right font-medium whitespace-nowrap tabular-nums">
                {formatSignedUSD(income ? t.amountCents : -t.amountCents)}
              </TableCell>
              <TableCell className="pr-4">
                <div className="flex justify-end gap-1">
                  <TransactionDialog
                    today={today}
                    members={members}
                    laptops={laptops}
                    transaction={{
                      id: t.id,
                      userId: t.userId,
                      type: t.type as TransactionType,
                      category: t.category,
                      amount: centsToInput(t.amountCents),
                      occurredAt: toDateInput(t.occurredAt),
                      description: t.description,
                      laptopId: t.laptopId,
                      attachments: t.attachments,
                    }}
                    trigger={
                      <IconButton label="Edit transaction">
                        <PencilIcon />
                      </IconButton>
                    }
                  />
                  <ConfirmAction
                    title="Delete this transaction?"
                    description={`${categoryLabel(t.category)} of ${formatSignedUSD(
                      income ? t.amountCents : -t.amountCents,
                    )} on ${formatDate(t.occurredAt)}. This can't be undone.`}
                    action={deleteTransaction.bind(null, t.id)}
                    trigger={
                      <IconButton label="Delete transaction">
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
