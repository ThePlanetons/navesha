"use client";

import Link from "next/link";

import { useDeferredValue, useMemo, useState } from "react";

import {
  ArrowRight,
  ChevronRight,
  Gift,
  LayoutGrid,
  PackageOpen,
  Rows3,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

import { usePosterPrices } from "@/contexts/poster-prices-provider";

import type { StorefrontCollection } from "../../../actions";
import { OFFER, POSTER_SIZES, type PosterSize } from "./catalog";
import ProductCard from "./product-card";

type SortKey = "featured" | "name_asc" | "name_desc";

const SORTS: { value: SortKey; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "name_asc", label: "Name: A to Z" },
  { value: "name_desc", label: "Name: Z to A" },
];

type Density = "comfortable" | "compact";

export default function CollectionProductsView({ collection }: { collection: StorefrontCollection }) {
  const { prices, ready } = usePosterPrices();

  const [query, setQuery] = useState("");
  const [size, setSize] = useState<PosterSize>("A3");
  const [sort, setSort] = useState<SortKey>("featured");
  const [density, setDensity] = useState<Density>("comfortable");

  const search = useDeferredValue(query.trim().toLowerCase());

  const products = useMemo(() => {
    const list = collection.products.filter(
      (product) =>
        !search ||
        product.name.toLowerCase().includes(search) ||
        product.sku.toLowerCase().includes(search)
    );

    if (sort === "featured") {
      // Products with photos first, keeping the collection's own order.
      return list.sort((a, b) => Number(b.images.length > 0) - Number(a.images.length > 0));
    }

    const direction = sort === "name_asc" ? 1 : -1;
    return list.sort((a, b) => direction * a.name.localeCompare(b.name, undefined, { numeric: true }));
  }, [collection.products, search, sort]);

  const total = collection.products.length;
  const filtering = search.length > 0;

  return (
    <div className="px-3 pb-20 sm:px-4 md:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-sm text-muted-foreground">
        <Link href="/" className="transition hover:text-foreground">
          Home
        </Link>
        <ChevronRight className="h-3.5 w-3.5" />
        {collection.category && (
          <>
            <span>{collection.category.name}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </>
        )}
        <span className="font-medium text-foreground">{collection.title}</span>
      </nav>

      {/* Header */}
      <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">{collection.title}</h1>

          <p className="mt-2 text-muted-foreground">
            {total === 0
              ? "New posters are on the way"
              : `${total} ${total === 1 ? "poster" : "posters"} · Printed in A3, A4 and A5`}
          </p>
        </div>

        {ready && total > 0 && (
          <p className="text-sm text-muted-foreground">
            From <span className="text-lg font-bold text-foreground">₹{Math.min(...POSTER_SIZES.map((s) => prices[s]))}</span>
          </p>
        )}
      </header>

      {/* Offer */}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl bg-gradient-to-r from-red-500 to-rose-500 px-5 py-3.5 text-white shadow-sm">
        <span className="flex items-center gap-2 font-semibold">
          <Gift className="h-5 w-5" />
          Buy {OFFER.buy}, get {OFFER.free} free
        </span>
        <span className="text-sm text-white/85">
          Mix any designs: every {OFFER.buy + OFFER.free}th poster in the same size is on us, applied at checkout.
        </span>
      </div>

      {total === 0 ? (
        <EmptyCollection related={collection.related} />
      ) : (
        <>
          {/* Toolbar */}
          <div className="sticky top-[4.75rem] z-30 -mx-3 mt-6 border-b border-transparent bg-background/85 px-3 py-3 backdrop-blur-xl sm:-mx-4 sm:px-4 md:top-[6rem] md:-mx-6 md:px-6 lg:-mx-8 lg:px-8">
            <div className="flex flex-wrap items-center gap-3">
              {/* Search */}
              <label className="relative w-full sm:w-72">
                <span className="sr-only">Search this collection</span>
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Search ${collection.title}`}
                  className="h-11 w-full rounded-full border bg-background pl-10 pr-10 text-sm outline-none transition focus:border-red-400 focus:ring-4 focus:ring-red-500/10"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear search"
                    className="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </label>

              {/* Size: sets the price shown on every card */}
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
                      <span className={cn("text-xs font-medium", size === option ? "text-background/70" : "")}>
                        ₹{prices[option]}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="ml-auto flex items-center gap-2">
                <span className="hidden text-sm text-muted-foreground lg:inline">
                  {filtering ? `${products.length} of ${total}` : `${total} ${total === 1 ? "poster" : "posters"}`}
                </span>

                <Select value={sort} onValueChange={(value) => setSort(value as SortKey)}>
                  <SelectTrigger className="!h-11 w-44 rounded-full px-4" aria-label="Sort by">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SORTS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* Density */}
                <div className="hidden h-11 items-center rounded-full border bg-background p-1 md:flex">
                  {(
                    [
                      { value: "comfortable", icon: Rows3, label: "Larger posters" },
                      { value: "compact", icon: LayoutGrid, label: "More per row" },
                    ] as const
                  ).map(({ value, icon: Icon, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setDensity(value)}
                      aria-label={label}
                      aria-pressed={density === value}
                      title={label}
                      className={cn(
                        "flex h-full w-9 items-center justify-center rounded-full transition",
                        density === value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Grid */}
          {products.length > 0 ? (
            <div
              className={cn(
                "mt-6 grid grid-cols-2 gap-x-4 gap-y-10 sm:gap-x-5",
                density === "comfortable" ? "md:grid-cols-3 xl:grid-cols-4" : "md:grid-cols-4 xl:grid-cols-5"
              )}
            >
              {products.map((product, index) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  collectionSlug={collection.slug}
                  size={size}
                  priority={index < 4}
                />
              ))}
            </div>
          ) : (
            <div className="mt-10 flex flex-col items-center rounded-3xl border border-dashed px-6 py-16 text-center">
              <Search className="h-8 w-8 text-muted-foreground" />
              <p className="mt-4 text-lg font-semibold">No posters match &ldquo;{query.trim()}&rdquo;</p>
              <p className="mt-1 text-sm text-muted-foreground">Try a different name, or clear the search to see all {total}.</p>
              <button
                type="button"
                onClick={() => setQuery("")}
                className="mt-6 inline-flex h-10 items-center rounded-full border px-5 text-sm font-semibold transition hover:bg-muted"
              >
                Clear search
              </button>
            </div>
          )}

          {collection.related.length > 0 && <RelatedCollections related={collection.related} />}
        </>
      )}

      {/* Reassurance */}
      <ul className="mt-16 grid gap-3 sm:grid-cols-3">
        {[
          { icon: Sparkles, title: "Three sizes", text: "Every poster in A3, A4 and A5" },
          { icon: Gift, title: `Buy ${OFFER.buy}, get ${OFFER.free} free`, text: "Any designs, same size, applied at checkout" },
          { icon: ShieldCheck, title: "Secure payment", text: "Pay safely with Razorpay" },
        ].map(({ icon: Icon, title, text }) => (
          <li key={title} className="flex items-center gap-4 rounded-2xl bg-muted/60 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-background text-red-500 shadow-sm">
              <Icon className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{title}</span>
              <span className="block text-sm text-muted-foreground">{text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RelatedCollections({ related }: { related: StorefrontCollection["related"] }) {
  return (
    <section className="mt-20">
      <h2 className="text-xl font-bold tracking-tight sm:text-2xl">Keep exploring</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {related.map((item) => (
          <Link
            key={item.id}
            href={`/featured-collections/${item.slug}`}
            className="rounded-full border px-4 py-2 text-sm font-medium transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
          >
            {item.title}
          </Link>
        ))}
      </div>
    </section>
  );
}

function EmptyCollection({ related }: { related: StorefrontCollection["related"] }) {
  return (
    <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed px-6 py-20 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-500">
        <PackageOpen className="h-9 w-9" />
      </div>

      <h2 className="mt-6 text-2xl font-bold tracking-tight">No posters here yet</h2>
      <p className="mt-2 max-w-md text-muted-foreground">
        We&apos;re still printing this collection. Check back soon, or find something you love in the meantime.
      </p>

      {related.length > 0 && (
        <div className="mt-8 flex max-w-2xl flex-wrap justify-center gap-2">
          {related.map((item) => (
            <Link
              key={item.id}
              href={`/featured-collections/${item.slug}`}
              className="rounded-full border px-4 py-2 text-sm font-medium transition hover:border-red-300 hover:bg-red-50 hover:text-red-600"
            >
              {item.title}
            </Link>
          ))}
        </div>
      )}

      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center gap-2 rounded-full bg-red-500 px-6 text-sm font-semibold text-white transition hover:bg-red-600"
      >
        <ArrowRight className="h-4 w-4" />
        Browse all collections
      </Link>
    </div>
  );
}
