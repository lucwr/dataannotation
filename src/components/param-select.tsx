"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { OptionSelect, type Option } from "@/components/option-select";
import { cn } from "@/lib/utils";

/** A select bound to one URL search param. Choosing `defaultValue` removes the param. */
export function ParamSelect({
  param,
  value,
  defaultValue = "all",
  options,
  current,
  label,
  className,
}: {
  param: string;
  value: string;
  defaultValue?: string;
  options: readonly Option[];
  /** The page's current search params, so other filters are preserved. */
  current: Record<string, string>;
  label: string;
  className?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();

  return (
    <OptionSelect
      aria-label={label}
      size="sm"
      options={options}
      value={value}
      className={cn("w-auto min-w-36", pending && "opacity-60", className)}
      onValueChange={(next) => {
        const params = new URLSearchParams(current);
        if (next === defaultValue) params.delete(param);
        else params.set(param, next);
        const qs = params.toString();
        startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
      }}
    />
  );
}
