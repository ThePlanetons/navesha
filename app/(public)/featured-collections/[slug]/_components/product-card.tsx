"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useEffect, useRef, useState } from "react";

import { Check, ImageOff, ShoppingBag } from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

import { useCart } from "@/contexts/cart-provider";
import { usePosterPrices } from "@/contexts/poster-prices-provider";

import type { StorefrontProduct } from "../../../actions";
import { comparePrice, POSTER_SIZES, type PosterSize } from "./catalog";

type ProductCardProps = {
  product: StorefrontProduct;
  collectionSlug: string;
  /** The size chosen in the toolbar; each card can still pick its own. */
  size: PosterSize;
  /** Load the image early (first row). */
  priority?: boolean;
};

export default function ProductCard({ product, collectionSlug, size, priority }: ProductCardProps) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { prices, ready } = usePosterPrices();

  // A size picked on this card wins until the toolbar size changes.
  const [picked, setPicked] = useState<{ for: PosterSize; size: PosterSize } | null>(null);
  const selected = picked && picked.for === size ? picked.size : size;

  const [added, setAdded] = useState(false);
  const addedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(addedTimer.current), []);

  const href = `/featured-collections/${collectionSlug}/${product.slug}`;
  const [cover, hover] = product.images;

  const price = prices[selected];
  const was = comparePrice(price);
  const off = was > 0 ? Math.round(((was - price) / was) * 100) : 0;

  const add = () => {
    addToCart(product.sku, selected);

    setAdded(true);
    clearTimeout(addedTimer.current);
    addedTimer.current = setTimeout(() => setAdded(false), 1600);

    toast.success(`${product.name} (${selected}) added to cart`, {
      action: { label: "Checkout", onClick: () => router.push("/checkout") },
    });
  };

  return (
    <article className="group relative flex flex-col">
      {/* Image */}
      <Link
        href={href}
        className="relative block aspect-[4/5] overflow-hidden rounded-[1.75rem] bg-muted ring-1 ring-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
        aria-label={product.name}
      >
        {cover ? (
          <>
            <Image
              src={cover.image_url}
              alt={product.name}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
              className={cn(
                "object-cover transition duration-700 ease-out group-hover:scale-[1.04]",
                hover && "group-hover:opacity-0"
              )}
            />

            {hover && (
              <Image
                src={hover.image_url}
                alt=""
                fill
                sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                className="scale-[1.04] object-cover opacity-0 transition duration-700 ease-out group-hover:scale-100 group-hover:opacity-100"
              />
            )}
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="h-8 w-8" />
            <span className="text-xs">Photo coming soon</span>
          </div>
        )}

        {ready && off > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-red-500 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
            {off}% off
          </span>
        )}

        {product.images.length > 1 && (
          <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-neutral-700 shadow-sm backdrop-blur">
            {product.images.length} looks
          </span>
        )}
      </Link>

      {/* Details */}
      <div className="flex flex-1 flex-col gap-3 px-1 pt-4">
        <Link href={href} className="line-clamp-2 text-[15px] font-semibold leading-snug hover:text-red-600 sm:text-base">
          {product.name}
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          {ready ? (
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold tracking-tight">₹{price}</span>
              <span className="text-sm text-muted-foreground line-through">₹{was}</span>
            </div>
          ) : (
            <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
          )}

          {/* Size */}
          <div role="radiogroup" aria-label="Size" className="flex rounded-full bg-muted p-0.5">
            {POSTER_SIZES.map((option) => (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={selected === option}
                onClick={() => setPicked({ for: size, size: option })}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-semibold transition",
                  selected === option
                    ? "bg-white text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={add}
          disabled={!ready}
          className={cn(
            "mt-auto inline-flex h-11 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-60",
            added ? "bg-emerald-600" : "bg-red-500 hover:bg-red-600"
          )}
        >
          {added ? (
            <>
              <Check className="h-4 w-4" />
              Added
            </>
          ) : (
            <>
              <ShoppingBag className="h-4 w-4" />
              Add to cart
            </>
          )}
        </button>
      </div>
    </article>
  );
}
