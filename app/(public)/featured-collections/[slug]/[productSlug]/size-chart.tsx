"use client";

import { useState } from "react";

import { Check, Ruler, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { usePosterPrices } from "@/contexts/poster-prices-provider";
import { cn } from "@/lib/utils";

import { POSTER_SIZES, SIZE_DETAILS, type PosterSize } from "../_components/catalog";

const BEST_FOR: Record<PosterSize, string> = {
  A3: "A feature wall, above a bed or desk",
  A4: "Gallery walls and smaller rooms",
  A5: "Desks, shelves and small frames",
};

/** Paper drawn to scale inside the comparison box (percent of the A3 sheet). */
const SCALE: Record<PosterSize, { width: string; height: string }> = {
  A3: { width: "100%", height: "100%" },
  A4: { width: "70.7%", height: "70.7%" },
  A5: { width: "50%", height: "50%" },
};

/** "Size chart" link that opens every size side by side; picking a row selects it. */
export default function SizeChart({
  selected,
  onSelect,
}: {
  selected: PosterSize;
  onSelect: (size: PosterSize) => void;
}) {
  const { prices, ready } = usePosterPrices();
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1.5 text-sm font-semibold text-red-600 underline-offset-4 transition hover:text-red-700 hover:underline"
        >
          <Ruler className="h-4 w-4" />
          Size chart
        </button>
      </DialogTrigger>

      <DialogContent showCloseButton={false} className="max-h-[90vh] gap-0 overflow-y-auto rounded-3xl p-0 sm:max-w-2xl">
        <div className="border-b px-6 py-5">
          <div className="flex items-center justify-between gap-4">
            <DialogTitle className="text-xl font-bold tracking-tight">Size chart</DialogTitle>
            {/* Same close button as the admin dialogs, centred on the title. */}
            <DialogClose asChild>
              <Button variant="ghost" size="icon-sm" className="shrink-0 cursor-pointer bg-gray-100 hover:bg-gray-200">
                <X />
                <span className="sr-only">Close</span>
              </Button>
            </DialogClose>
          </div>
          <DialogDescription className="mt-1 text-sm text-muted-foreground">
            Standard A-paper sizes. Each size up has twice the area of the one before.
          </DialogDescription>
        </div>

        <div className="grid gap-6 p-6 sm:grid-cols-[200px_minmax(0,1fr)]">
          {/* To-scale comparison */}
          <div className="flex flex-col items-center">
            <div className="relative aspect-[297/420] w-40 sm:w-full">
              {[...POSTER_SIZES].map((size) => {
                const active = size === selected;

                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => onSelect(size)}
                    aria-label={`Choose ${size}`}
                    style={SCALE[size]}
                    className={cn(
                      "absolute bottom-0 left-0 flex items-start justify-end rounded-md border-2 p-1.5 text-xs font-bold transition",
                      active
                        ? "z-10 border-red-500 bg-red-100/80 text-red-600"
                        : "border-neutral-300 bg-white/60 text-neutral-500 hover:border-neutral-400"
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 text-center text-xs text-muted-foreground">Drawn to scale</p>
          </div>

          {/* Table */}
          <div>
            <div className="overflow-hidden rounded-2xl border">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Size</th>
                    <th className="px-4 py-3 font-semibold">Centimetres</th>
                    <th className="px-4 py-3 font-semibold">Inches</th>
                    <th className="px-4 py-3 text-right font-semibold">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {POSTER_SIZES.map((size) => {
                    const active = size === selected;

                    return (
                      <tr
                        key={size}
                        onClick={() => onSelect(size)}
                        className={cn("cursor-pointer transition", active ? "bg-red-50/70" : "hover:bg-muted/40")}
                      >
                        <td className="px-4 py-3.5">
                          <span className="flex items-center gap-2 font-bold">
                            {active && <Check className="h-4 w-4 text-red-500" strokeWidth={3} />}
                            {size}
                          </span>
                          <span className="text-xs text-muted-foreground">{SIZE_DETAILS[size].note}</span>
                        </td>
                        <td className="px-4 py-3.5 tabular-nums">{SIZE_DETAILS[size].cm.replace(" cm", "")}</td>
                        <td className="px-4 py-3.5 tabular-nums">{SIZE_DETAILS[size].inches.replace(" in", "")}</td>
                        <td className={cn("px-4 py-3.5 text-right font-bold", active && "text-red-600")}>
                          {ready ? `₹${prices[size]}` : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="mt-4 space-y-2 text-sm">
              {POSTER_SIZES.map((size) => (
                <li key={size} className="flex gap-2">
                  <span className="w-7 shrink-0 font-semibold">{size}</span>
                  <span className="text-muted-foreground">{BEST_FOR[size]}</span>
                </li>
              ))}
            </ul>

            <p className="mt-4 rounded-xl bg-muted/50 px-3 py-2.5 text-xs text-muted-foreground">
              Tip: A4 is the size of a standard sheet of printer paper, so hold one up to your wall to picture it.
            </p>
          </div>
        </div>

        <div className="flex justify-end border-t px-6 py-4">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex h-11 items-center rounded-full bg-red-500 px-6 text-sm font-semibold text-white transition hover:bg-red-600"
          >
            Continue with {selected}
            {ready && ` · ₹${prices[selected]}`}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
