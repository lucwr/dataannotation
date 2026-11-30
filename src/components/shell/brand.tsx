import { APP_NAME } from "@/lib/constants";

export function Brand() {
  return (
    <div className="flex items-center gap-2">
      <div className="grid size-7 place-items-center rounded-lg bg-primary text-[11px] font-bold tracking-tight text-primary-foreground">
        DA
      </div>
      <span className="text-sm font-semibold tracking-tight">{APP_NAME}</span>
    </div>
  );
}
