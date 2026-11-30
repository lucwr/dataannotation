import { AlertTriangleIcon, CheckIcon, ClockIcon } from "lucide-react";
import { SoftBadge } from "@/components/status-badge";
import { formatDate } from "@/lib/dates";
import type { RentStatus } from "@/lib/rent";

/** This month's rent state for a laptop: icon + text, color only as a secondary cue. */
export function RentBadge({ rent }: { rent: RentStatus }) {
  switch (rent.kind) {
    case "PAID":
      return (
        <SoftBadge tone="good" className="gap-1">
          <CheckIcon className="size-3" aria-hidden /> Paid · next {formatDate(rent.nextDue)}
        </SoftBadge>
      );
    case "OVERDUE":
      return (
        <SoftBadge tone="bad" className="gap-1">
          <AlertTriangleIcon className="size-3" aria-hidden /> Overdue {rent.days} day{rent.days === 1 ? "" : "s"}
        </SoftBadge>
      );
    case "DUE_SOON":
      return (
        <SoftBadge tone="progress" className="gap-1">
          <ClockIcon className="size-3" aria-hidden /> {rent.days === 0 ? "Due today" : `Due in ${rent.days} day${rent.days === 1 ? "" : "s"}`}
        </SoftBadge>
      );
    case "UPCOMING":
      return <span className="text-sm text-muted-foreground">Due {formatDate(rent.due)}</span>;
    case "NOT_STARTED":
      return <span className="text-sm text-muted-foreground">First payment next month</span>;
    default:
      return <span className="text-sm text-muted-foreground">—</span>;
  }
}
