import { cn } from "@/lib/utils";

import { statusMeta } from "../statuses";

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  const meta = statusMeta(status);

  return (
    <span
      title={meta.hint}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset",
        meta.tone,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", meta.dot)} />
      {meta.label}
    </span>
  );
}
