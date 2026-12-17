"use client";

import { Check, Copy, Printer } from "lucide-react";
import { useState } from "react";

/** Copies the order number, with a moment of "Copied" feedback. */
export function CopyOrderNumber({ value, label = "order number" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // Clipboard blocked: the number is still on screen to copy by hand.
        }
      }}
      className="inline-flex items-center gap-2 rounded-full border bg-background px-4 py-2 font-mono text-sm font-semibold transition hover:bg-muted print:border-0 print:px-0"
      aria-label={`Copy ${label} ${value}`}
    >
      {value}
      <span className="text-muted-foreground print:hidden">
        {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
      </span>
    </button>
  );
}

export function PrintReceipt() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-full border px-6 font-semibold transition hover:bg-muted"
    >
      <Printer className="h-4 w-4" />
      Print receipt
    </button>
  );
}
