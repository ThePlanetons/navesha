"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { useEffect, useRef, useState } from "react";

import {
  Check,
  ChevronRight,
  Gift,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Truck,
  Zap,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

import { useCart } from "@/contexts/cart-provider";
import { usePosterPrices } from "@/contexts/poster-prices-provider";

import type { StorefrontProductDetail } from "../../../actions";
import { comparePrice, OFFER, POSTER_SIZES, SHIPPING_AMOUNT, SIZE_DETAILS, type PosterSize } from "../_components/catalog";
import ProductCard from "../_components/product-card";
import ProductGallery from "./product-gallery";
import SizeChart from "./size-chart";

const MAX_QUANTITY = 20;

/** Each size's paper, drawn to scale (A3 is twice A4, which is twice A5). */
const PAPER: Record<PosterSize, string> = {
  A3: "h-14 w-10",
  A4: "h-10 w-7",
  A5: "h-7 w-5",
};

export default function ProductView({ detail }: { detail: StorefrontProductDetail }) {
  const { product, collection, more } = detail;

  const router = useRouter();
  const { cart, addToCart } = useCart();
  const { prices, ready } = usePosterPrices();

  const [size, setSize] = useState<PosterSize>("A3");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The mobile buy bar appears once the main buttons scroll away.
  const buyRef = useRef<HTMLDivElement>(null);
  const [showBar, setShowBar] = useState(false);

  useEffect(() => {
    const node = buyRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(([entry]) => setShowBar(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(node);

    return () => observer.disconnect();
  }, []);

  useEffect(() => () => clearTimeout(addedTimer.current), []);

  const price = prices[size];
  const was = comparePrice(price);
  const off = was > 0 ? Math.round(((was - price) / was) * 100) : 0;

  // Offer progress: posters of this size in the cart (any designs) and about to be added.
  const group = OFFER.buy + OFFER.free;
  const inCart = cart.filter((item) => item.size === size).reduce((sum, item) => sum + item.quantity, 0);
  const copies = inCart + quantity;
  const freeCopies = Math.floor(copies / group) * OFFER.free;
  const freeInCart = Math.floor(inCart / group) * OFFER.free;
  const newFree = freeCopies - freeInCart;
  const neededForFree = group - (inCart % group);
  // The group of 5 that the last copy (after adding) falls in, for the bar.
  const barStart = Math.floor(Math.max(copies - 1, 0) / group) * group;
  const segment = (i: number) => {
    const copy = barStart + i;
    return copy < inCart ? "cart" : copy < copies ? "adding" : "empty";
  };
  const total = price * (copies - freeCopies) - price * (inCart - Math.floor(inCart / group) * OFFER.free);

  const add = (thenCheckout = false) => {
    addToCart(product.sku, size, quantity);

    if (thenCheckout) {
      router.push("/checkout");
      return;
    }

    setAdded(true);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(false), 1600);

    toast.success(`${quantity} × ${product.name} (${size}) added to cart`, {
      action: { label: "Checkout", onClick: () => router.push("/checkout") },
    });
  };

  const share = async () => {
    const url = window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      // Share sheet closed: nothing to do.
    }
  };

  return (
    <div className="px-3 pb-24 sm:px-4 md:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1 text-sm text-muted-foreground">
        <Link href="/" className="shrink-0 transition hover:text-foreground">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        <Link href={`/featured-collections/${collection.slug}`} className="shrink-0 transition hover:text-foreground">
          {collection.title}
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate font-medium text-foreground">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] xl:gap-16">
        <ProductGallery images={product.images} name={product.name} />

        {/* Details */}
        <div className="lg:sticky lg:top-[6.5rem] lg:self-start">
          <div className="flex items-center justify-between gap-3">
            <Link
              href={`/featured-collections/${collection.slug}`}
              className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-red-600 transition hover:bg-red-100"
            >
              {collection.title}
            </Link>

            <button
              type="button"
              onClick={share}
              aria-label="Share"
              className="flex h-10 w-10 items-center justify-center rounded-full border text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              <Share2 className="h-4 w-4" />
            </button>
          </div>

          <h1 className="mt-5 text-4xl font-bold leading-[1.05] tracking-tight text-balance sm:text-5xl">{product.name}</h1>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="rounded-full border px-3 py-1 font-mono tracking-wide">SKU {product.sku}</span>
            <span className="rounded-full border px-3 py-1">Printed in A3 · A4 · A5</span>
          </div>

          {/* Price */}
          <div className="mt-7 flex items-end justify-between gap-4 rounded-3xl bg-gradient-to-br from-neutral-50 to-white p-5 ring-1 ring-black/5">
            {ready ? (
              <>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Price · {size}</p>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="text-5xl font-bold tracking-tight">₹{price}</span>
                    <span className="text-lg text-muted-foreground line-through">₹{was}</span>
                  </div>
                </div>
                {off > 0 && (
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-red-500 px-3 py-1 text-xs font-bold text-white shadow-sm shadow-red-500/30">
                      {off}% OFF
                    </span>
                    <p className="mt-1.5 text-sm font-semibold text-emerald-700">You save ₹{was - price}</p>
                  </div>
                )}
              </>
            ) : (
              <div className="h-14 w-48 animate-pulse rounded-2xl bg-muted" />
            )}
          </div>

          {/* Size */}
          <fieldset className="mt-8">
            <div className="flex items-baseline justify-between">
              <legend className="text-sm font-semibold">Choose a size</legend>
              <SizeChart selected={size} onSelect={setSize} />
            </div>

            <div role="radiogroup" aria-label="Size" className="mt-3 grid grid-cols-3 gap-3">
              {POSTER_SIZES.map((option) => {
                const selected = size === option;

                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setSize(option)}
                    className={cn(
                      "group relative flex flex-col rounded-2xl border-2 p-3.5 text-left transition sm:p-4",
                      selected
                        ? "border-red-500 bg-red-50/50 ring-4 ring-red-500/10"
                        : "border-border bg-background hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-sm"
                    )}
                  >
                    {/* Paper drawn to scale */}
                    <span className="flex h-14 items-end">
                      <span
                        className={cn(
                          "rounded-[3px] border-2 transition",
                          PAPER[option],
                          selected ? "border-red-500 bg-red-100" : "border-neutral-300 bg-neutral-100 group-hover:border-neutral-400"
                        )}
                      />
                    </span>

                    {selected && (
                      <span className="absolute right-2.5 top-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white">
                        <Check className="h-3 w-3" strokeWidth={3} />
                      </span>
                    )}

                    <span className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="text-lg font-bold leading-none">{option}</span>
                      <span className={cn("text-base font-bold leading-none", selected && "text-red-600")}>
                        {ready ? `₹${prices[option]}` : "—"}
                      </span>
                    </span>
                    <span className="mt-1.5 text-xs text-muted-foreground">
                      {SIZE_DETAILS[option].note} · {SIZE_DETAILS[option].cm}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Offer progress */}
          <div className="mt-6 rounded-2xl bg-red-50 p-4">
            <p className="flex items-center gap-2 text-sm font-semibold text-red-700">
              <Gift className="h-4 w-4 shrink-0" />
              {inCart === 0
                ? `Buy any ${group} posters in ${size}, pay for only ${OFFER.buy}. Mix designs freely`
                : `You have ${inCart} ${size} ${inCart === 1 ? "poster" : "posters"} in your cart · ${neededForFree} more for a free one`}
            </p>

            <div className="mt-3 flex gap-1.5" aria-hidden>
              {Array.from({ length: group }).map((_, i) => (
                <span
                  key={i}
                  className={cn(
                    "h-2 flex-1 rounded-full transition-colors",
                    segment(i) === "cart" && "bg-red-500",
                    segment(i) === "adding" && "bg-[repeating-linear-gradient(45deg,#ef4444_0_4px,#fca5a5_4px_8px)]",
                    segment(i) === "empty" && "bg-red-200"
                  )}
                />
              ))}
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-red-700/80">
              <span>
                {newFree > 0 ? (
                  <span className="font-semibold text-emerald-700">
                    Adding {quantity} makes {copies} {size} posters, so {newFree === 1 ? "1 is" : `${newFree} are`} free
                  </span>
                ) : (
                  <>Adding {quantity} makes {copies} of {barStart + group} {size} posters</>
                )}
              </span>
              <span className="flex items-center gap-3">
                {inCart > 0 && (
                  <span className="flex items-center gap-1">
                    <span className="h-2 w-2 rounded-full bg-red-500" /> In cart
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-[repeating-linear-gradient(45deg,#ef4444_0_2px,#fca5a5_2px_4px)]" /> Adding now
                </span>
              </span>
            </div>
          </div>

          {/* Quantity + buttons */}
          <div ref={buyRef} className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex h-12 items-center rounded-full border">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                disabled={quantity <= 1}
                aria-label="Decrease quantity"
                className="flex h-full w-11 items-center justify-center rounded-l-full transition hover:bg-muted disabled:opacity-40"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(MAX_QUANTITY, q + 1))}
                disabled={quantity >= MAX_QUANTITY}
                aria-label="Increase quantity"
                className="flex h-full w-11 items-center justify-center rounded-r-full transition hover:bg-muted disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => add()}
              disabled={!ready}
              className={cn(
                "inline-flex h-12 min-w-44 flex-1 items-center justify-center gap-2 rounded-full px-6 font-semibold text-white transition active:scale-[0.98] disabled:opacity-60",
                added ? "bg-emerald-600" : "bg-red-500 hover:bg-red-600"
              )}
            >
              {added ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
              {added ? "Added to cart" : !ready ? "Add to cart" : total === 0 ? "Add to cart · Free" : `Add to cart · ₹${total}`}
            </button>

            <button
              type="button"
              onClick={() => add(true)}
              disabled={!ready}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-foreground px-6 font-semibold text-background transition hover:bg-foreground/90 active:scale-[0.98] disabled:opacity-60"
            >
              <Zap className="h-4 w-4" />
              Buy now
            </button>
          </div>

          {/* Reassurance */}
          <ul className="mt-8 divide-y rounded-2xl border">
            {[
              { icon: Truck, title: `Flat ₹${SHIPPING_AMOUNT} shipping`, text: "One charge per order, however many posters" },
              { icon: Gift, title: `Buy ${OFFER.buy}, get ${OFFER.free} free`, text: "Any designs in the same size, applied at checkout" },
              { icon: ShieldCheck, title: "Secure payment", text: "Pay safely with Razorpay" },
            ].map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-4 p-4">
                <Icon className="h-5 w-5 shrink-0 text-red-500" />
                <span>
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="block text-sm text-muted-foreground">{text}</span>
                </span>
              </li>
            ))}
          </ul>

          {/* Description */}
          {product.description && <Description text={product.description} />}
        </div>
      </div>

      {/* More from the collection */}
      {more.length > 0 && (
        <section className="mt-24">
          <div className="flex items-end justify-between gap-4">
            <h2 className="text-2xl font-bold tracking-tight">More from {collection.title}</h2>
            <Link
              href={`/featured-collections/${collection.slug}`}
              className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-red-600 hover:text-red-700"
            >
              View all <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
            {more.slice(0, 4).map((item) => (
              <ProductCard key={item.id} product={item} collectionSlug={collection.slug} size={size} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile buy bar */}
      <div
        className={cn(
          "fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 px-4 py-3 backdrop-blur-xl transition-transform duration-300 lg:hidden",
          showBar ? "translate-y-0" : "translate-y-full"
        )}
      >
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{product.name}</p>
            <p className="text-sm text-muted-foreground">
              {size} · {ready ? `₹${price}` : "—"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => add()}
            disabled={!ready}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-5 text-sm font-semibold text-white transition disabled:opacity-60",
              added ? "bg-emerald-600" : "bg-red-500 hover:bg-red-600"
            )}
          >
            {added ? <Check className="h-4 w-4" /> : <ShoppingBag className="h-4 w-4" />}
            {added ? "Added" : "Add to cart"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The poster's description, folded when it's long. */
function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const long = text.length > 240;

  return (
    <section className="mt-8 rounded-3xl bg-muted/40 p-5 sm:p-6">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">About this poster</h2>
      <p className={cn("mt-3 whitespace-pre-line leading-relaxed text-neutral-700", long && !open && "line-clamp-4")}>{text}</p>
      {long && (
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="mt-3 text-sm font-semibold text-red-600 hover:text-red-700"
        >
          {open ? "Show less" : "Read more"}
        </button>
      )}
    </section>
  );
}
