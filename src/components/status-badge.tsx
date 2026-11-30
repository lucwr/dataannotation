import { STATUS_META, type MemberStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

const TONE_CLASSES = {
  neutral: "bg-muted text-foreground [--dot:var(--muted-foreground)]",
  info: "bg-sky-500/10 text-sky-800 dark:text-sky-300 [--dot:var(--color-sky-500)]",
  progress: "bg-amber-500/12 text-amber-800 dark:text-amber-300 [--dot:var(--color-amber-500)]",
  good: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 [--dot:var(--color-emerald-500)]",
  bad: "bg-red-500/10 text-red-800 dark:text-red-300 [--dot:var(--color-red-500)]",
  muted: "bg-muted text-muted-foreground [--dot:var(--muted-foreground)]",
} as const;

/** Pipeline status pill: always a text label, with a colored dot as the secondary cue. */
export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = STATUS_META[status as MemberStatus] ?? { label: status, tone: "neutral" as const };
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1.5 rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TONE_CLASSES[meta.tone],
        className,
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-(--dot)" />
      {meta.label}
    </span>
  );
}

export function SoftBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: React.ReactNode;
  tone?: keyof typeof TONE_CLASSES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center rounded-full px-2 text-xs font-medium whitespace-nowrap",
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
