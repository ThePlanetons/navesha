"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { AlertTriangle, ArrowRight, Gift, ImageOff, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { useCart } from "@/contexts/cart-provider";
import { cn } from "@/lib/utils";
import { comparePrice, OFFER, OFFER_GROUP, SHIPPING_AMOUNT, type SizeOffer } from "@/lib/shop";

import { type CartLine, useCartDetails } from "./use-cart-details";

type CartDrawerProps = {
  /** Closes the drawer (before navigating away). */
  onCheckout: () => void;
};

export default function CartDrawer({ onCheckout }: CartDrawerProps) {
  const router = useRouter();

  const { lines, totals, loading, failed, hasUnavailable } = useCartDetails();

  const go = (href: string) => {
    onCheckout();
    router.push(href);
  };

  return (
    <DrawerContent className="ml-auto flex h-full w-full flex-col rounded-none border-l bg-background sm:max-w-md">
      {/* Header: same close button as the admin dialogs and the size chart */}
      <div className="border-b px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <DrawerTitle className="text-lg font-bold tracking-tight">Your cart</DrawerTitle>
          <DrawerClose asChild>
            <Button variant="ghost" size="icon-sm" className="shrink-0 cursor-pointer bg-gray-100 hover:bg-gray-200">
              <X />
              <span className="sr-only">Close cart</span>
            </Button>
          </DrawerClose>
        </div>
        <DrawerDescription className="text-sm text-muted-foreground">
          {loading
            ? "Loading…"
            : totals.items === 0
              ? "Nothing here yet"
              : `${totals.items} ${totals.items === 1 ? "poster" : "posters"}`}
        </DrawerDescription>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading ? (
          <div className="space-y-5">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="flex gap-4">
                <div className="aspect-[4/5] w-20 animate-pulse rounded-2xl bg-muted" />
                <div className="flex-1 space-y-2 pt-1">
                  <div className="h-4 w-3/4 animate-pulse rounded-full bg-muted" />
                  <div className="h-3 w-16 animate-pulse rounded-full bg-muted" />
                  <div className="mt-4 h-9 w-28 animate-pulse rounded-full bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : failed ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <AlertTriangle className="h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">We couldn&apos;t load your cart</p>
            <p className="text-sm text-muted-foreground">Check your connection and open the cart again.</p>
          </div>
        ) : lines.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-4 text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-500">
              <ShoppingBag className="h-9 w-9" />
            </div>
            <h3 className="mt-6 text-xl font-bold tracking-tight">Your cart is empty</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Find posters you love. Every {OFFER.buy + OFFER.free}th poster in the same size is free, in any designs.
            </p>
            <button
              type="button"
              onClick={() => go("/")}
              className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-red-500 px-6 text-sm font-semibold text-white transition hover:bg-red-600"
            >
              Start shopping
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <ul className="divide-y">
            {lines.map((line) => (
              <CartItem key={`${line.sku}-${line.size}`} line={line} onNavigate={onCheckout} />
            ))}
          </ul>
        )}
      </div>

      {/* Summary */}
      {!loading && lines.length > 0 && (
        <div className="space-y-4 border-t bg-muted/30 px-5 pb-5 pt-4">
          {hasUnavailable && (
            <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              Some posters are no longer available. Remove them to check out.
            </p>
          )}

          <OfferProgress sizes={totals.sizes} />

          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-medium">₹{totals.subtotal.toLocaleString("en-IN")}</dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <dt className="flex items-center gap-1.5">
                  <Gift className="h-3.5 w-3.5" />
                  Buy {OFFER.buy}, get {OFFER.free} free
                </dt>
                <dd className="font-medium">−₹{totals.discount.toLocaleString("en-IN")}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Shipping</dt>
              <dd className="font-medium">₹{SHIPPING_AMOUNT}</dd>
            </div>
            <div className="flex items-baseline justify-between border-t pt-3">
              <dt className="text-base font-semibold">Total</dt>
              <dd className="text-2xl font-bold tracking-tight">₹{totals.total.toLocaleString("en-IN")}</dd>
            </div>
          </dl>

          <button
            type="button"
            disabled={hasUnavailable}
            onClick={() => go("/checkout")}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-red-500 font-semibold text-white transition hover:bg-red-600 active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50"
          >
            Checkout
            <ArrowRight className="h-4 w-4" />
          </button>

          <DrawerClose className="w-full text-center text-sm font-medium text-muted-foreground transition hover:text-foreground">
            Continue shopping
          </DrawerClose>
        </div>
      )}
    </DrawerContent>
  );
}

function CartItem({ line, onNavigate }: { line: CartLine; onNavigate: () => void }) {
  const { addToCart, decreaseQuantity, removeFromCart } = useCart();

  const remove = () => {
    removeFromCart(line.sku, line.size);

    toast(`Removed ${line.name}`, {
      action: { label: "Undo", onClick: () => addToCart(line.sku, line.size, line.quantity) },
    });
  };

  const image = (
    <div className="relative aspect-[4/5] w-20 shrink-0 overflow-hidden rounded-2xl bg-muted ring-1 ring-black/5">
      {line.image ? (
        <Image src={line.image} alt={line.name} fill sizes="80px" className="object-cover" />
      ) : (
        <div className="flex h-full items-center justify-center text-muted-foreground">
          <ImageOff className="h-5 w-5" />
        </div>
      )}
    </div>
  );

  return (
    <li className={cn("flex gap-4 py-4 first:pt-0", line.unavailable && "opacity-60")}>
      {line.href ? (
        <Link href={line.href} onClick={onNavigate}>
          {image}
        </Link>
      ) : (
        image
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {line.href ? (
              <Link href={line.href} onClick={onNavigate} className="line-clamp-2 text-sm font-semibold hover:text-red-600">
                {line.name}
              </Link>
            ) : (
              <p className="line-clamp-2 text-sm font-semibold">{line.name}</p>
            )}
            <p className="mt-0.5 text-xs text-muted-foreground">
              Size {line.size} · ₹{line.price} each
            </p>
          </div>

          <button
            type="button"
            onClick={remove}
            aria-label={`Remove ${line.name}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>

        {line.unavailable ? (
          <p className="mt-2 text-xs font-medium text-amber-700">No longer available</p>
        ) : (
          <>
            <div className="mt-auto flex items-center justify-between pt-3">
              <div className="flex h-9 items-center rounded-full border bg-background">
                <button
                  type="button"
                  onClick={() => decreaseQuantity(line.sku, line.size)}
                  aria-label="Decrease quantity"
                  className="flex h-full w-9 items-center justify-center rounded-l-full transition hover:bg-muted"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-7 text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
                <button
                  type="button"
                  onClick={() => addToCart(line.sku, line.size)}
                  aria-label="Increase quantity"
                  className="flex h-full w-9 items-center justify-center rounded-r-full transition hover:bg-muted"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="text-right">
                <p className="text-xs text-muted-foreground line-through">
                  ₹{(comparePrice(line.price) * line.quantity).toLocaleString("en-IN")}
                </p>
                <p className="font-bold">₹{line.lineTotal.toLocaleString("en-IN")}</p>
              </div>
            </div>

          </>
        )}
      </div>
    </li>
  );
}

/** Buy 4, get 1 free, per size across designs: how far each size has got. */
export function OfferProgress({ sizes }: { sizes: SizeOffer[] }) {
  if (sizes.length === 0) return null;

  return (
    <div className="space-y-2.5 rounded-2xl bg-red-50 p-3.5">
      <p className="flex items-center gap-2 text-sm font-semibold text-red-700">
        <Gift className="h-4 w-4" />
        Buy {OFFER.buy}, get {OFFER.free} free · any designs, same size
      </p>

      {sizes.map((size) => {
        const filled = size.count % OFFER_GROUP;

        return (
          <div key={size.size}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-neutral-800">
                {size.size} · {size.count} {size.count === 1 ? "poster" : "posters"}
              </span>
              <span className={size.free > 0 ? "font-semibold text-emerald-700" : "text-red-700/80"}>
                {size.free > 0 && `${size.free} free${filled > 0 ? " · " : ""}`}
                {filled > 0 || size.free === 0
                  ? `${size.toNextFree} more for ${size.free > 0 ? "another" : "a free one"}`
                  : ""}
              </span>
            </div>
            <div className="mt-1.5 flex gap-1" aria-hidden>
              {Array.from({ length: OFFER_GROUP }).map((_, i) => (
                <span
                  key={i}
                  className={cn("h-1.5 flex-1 rounded-full", i < (filled || (size.free > 0 ? OFFER_GROUP : 0)) ? "bg-red-500" : "bg-red-200")}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
