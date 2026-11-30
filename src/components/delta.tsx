import { ArrowDownRightIcon, ArrowUpRightIcon, MinusIcon } from "lucide-react";
import { formatSignedUSD } from "@/lib/money";
import { cn } from "@/lib/utils";

/** Signed change vs a named period. Color = direction × whether "up" is good; the arrow + sign carry it too. */
export function Delta({
  cents,
  versus,
  upIsGood = true,
}: {
  cents: number;
  versus: string;
  upIsGood?: boolean;
}) {
  const Icon = cents > 0 ? ArrowUpRightIcon : cents < 0 ? ArrowDownRightIcon : MinusIcon;
  const good = cents === 0 ? null : (cents > 0) === upIsGood;
  return (
    <span className="inline-flex items-center gap-1">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 font-medium",
          good === true && "text-emerald-700 dark:text-emerald-400",
          good === false && "text-red-700 dark:text-red-400",
        )}
      >
        <Icon className="size-3.5" aria-hidden />
        {formatSignedUSD(cents)}
      </span>
      <span>vs {versus}</span>
    </span>
  );
}
