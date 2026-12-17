"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";
import { usePosterPrices } from "@/contexts/poster-prices-provider";

import { POSTER_SIZES, type PosterSize } from "../featured-collections/[slug]/_components/catalog";
import ProductCard from "../featured-collections/[slug]/_components/product-card";
import type { HomeData } from "../actions";

/** A few posters to add to the cart straight from the home page. */
export default function HomePicks({ picks }: { picks: HomeData["picks"] }) {
  const { prices, ready } = usePosterPrices();
  const [size, setSize] = useState<PosterSize>("A3");

  if (picks.length === 0) return null;

  return (
    <section id="shop" className="scroll-mt-28 px-3 pt-6 sm:px-4 sm:pt-8 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-red-500">Shop posters</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Ready for your wall</h2>
        </div>

        <div role="radiogroup" aria-label="Poster size" className="flex h-11 items-center rounded-full border bg-background p-1">
          {POSTER_SIZES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={size === option}
              onClick={() => setSize(option)}
              className={cn(
                "flex h-full items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition",
                size === option ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {option}
              {ready && (
                <span className={cn("text-xs font-medium", size === option && "text-background/70")}>₹{prices[option]}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5 md:grid-cols-3 xl:grid-cols-4">
        {picks.map((product) => (
          <ProductCard key={product.id} product={product} collectionSlug={product.collectionSlug} size={size} />
        ))}
      </div>
    </section>
  );
}
