"use client";

import { useState } from "react";

import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { ACTION_LABEL, DANGEROUS, statusMeta, type OrderStatus } from "../statuses";
import type { ShippingDetails } from "../types";

export const COURIERS = ["India Post", "DTDC", "Delhivery", "Blue Dart", "Ekart", "Xpressbees", "Shadowfax"];

type Props = {
  /** The status being moved to; null closes the dialog. */
  target: OrderStatus | null;
  /** "#NV-1234" or "3 orders". */
  subject: string;
  /** Ask for courier and tracking when shipping one order. */
  askShipping?: boolean;
  initialShipping?: ShippingDetails;
  onClose: () => void;
  onConfirm: (shipping?: ShippingDetails) => Promise<boolean>;
};

const EXPLAIN: Partial<Record<OrderStatus, string>> = {
  paid: "Use this only when the money has reached you some other way. The order moves to \"To pack\".",
  processing: "The order moves to \"Packing\" so the team knows it is being printed.",
  shipped: "Add the courier and tracking number so you can answer the customer quickly. You can add them later too.",
  delivered: "The order is complete and moves to Completed orders.",
  cancelled: "The order will not be shipped. This can't be undone. If the customer paid, refund them in Razorpay, then mark the order as refunded.",
  refunded: "This only records the refund here. Make the actual refund in your Razorpay dashboard first.",
};

export function StatusDialog({ target, subject, askShipping, initialShipping, onClose, onConfirm }: Props) {
  const [shipping, setShipping] = useState<ShippingDetails>(initialShipping ?? {});
  const [busy, setBusy] = useState(false);

  const dangerous = target ? DANGEROUS.includes(target) : false;
  const showShipping = askShipping && target === "shipped";

  const confirm = async () => {
    setBusy(true);
    const done = await onConfirm(showShipping ? shipping : undefined);
    setBusy(false);
    if (done) onClose();
  };

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="sm:max-w-md">
        {target && (
          <>
            <DialogHeader>
              <DialogTitle>
                {ACTION_LABEL[target]}: {subject}
              </DialogTitle>
              <DialogDescription>{EXPLAIN[target] ?? `Moves to "${statusMeta(target).label}".`}</DialogDescription>
            </DialogHeader>

            {showShipping && (
              <div className="grid gap-4">
                <div className="grid gap-2">
                  <Label htmlFor="courier">Courier</Label>
                  <Input
                    id="courier"
                    list="couriers"
                    placeholder="e.g. India Post"
                    value={shipping.courier ?? ""}
                    onChange={(e) => setShipping((s) => ({ ...s, courier: e.target.value }))}
                  />
                  <datalist id="couriers">
                    {COURIERS.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="tracking_number">Tracking number</Label>
                  <Input
                    id="tracking_number"
                    placeholder="e.g. EK123456789IN"
                    value={shipping.tracking_number ?? ""}
                    onChange={(e) => setShipping((s) => ({ ...s, tracking_number: e.target.value }))}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="tracking_url">
                    Tracking link <span className="font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <Input
                    id="tracking_url"
                    type="url"
                    placeholder="https://"
                    value={shipping.tracking_url ?? ""}
                    onChange={(e) => setShipping((s) => ({ ...s, tracking_url: e.target.value }))}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button variant="outline" className="rounded-xl" onClick={onClose} disabled={busy}>
                Back
              </Button>
              <Button
                className={dangerous ? "rounded-xl bg-red-600 hover:bg-red-700" : "rounded-xl"}
                onClick={confirm}
                disabled={busy}
              >
                {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                {ACTION_LABEL[target]}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
