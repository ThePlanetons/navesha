import Link from "next/link";

import { SearchX } from "lucide-react";

/** Shown at once while a product loads, in the shape of the real page. */
export function ProductSkeleton() {
  return (
    <div className="px-3 pb-24 sm:px-4 md:px-6 lg:px-8" aria-busy="true" aria-label="Loading poster">
      <div className="h-4 w-64 max-w-full animate-pulse rounded-full bg-muted" />

      <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] xl:gap-16">
        <div className="flex flex-col-reverse gap-3 lg:flex-row">
          <div className="flex gap-3 lg:w-20 lg:flex-col">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-[4/5] w-16 animate-pulse rounded-xl bg-muted lg:w-full" />
            ))}
          </div>
          <div className="aspect-[4/5] flex-1 animate-pulse rounded-[2rem] bg-muted" />
        </div>

        <div>
          <div className="h-6 w-28 animate-pulse rounded-full bg-muted" />
          <div className="mt-4 h-10 w-4/5 animate-pulse rounded-2xl bg-muted" />
          <div className="mt-3 h-4 w-24 animate-pulse rounded-full bg-muted" />
          <div className="mt-6 h-10 w-48 animate-pulse rounded-full bg-muted" />
          <div className="mt-8 grid grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted" />
            ))}
          </div>
          <div className="mt-6 h-20 animate-pulse rounded-2xl bg-muted/70" />
          <div className="mt-6 flex gap-3">
            <div className="h-12 w-32 animate-pulse rounded-full bg-muted" />
            <div className="h-12 flex-1 animate-pulse rounded-full bg-muted" />
          </div>
          <div className="mt-3 h-12 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
    </div>
  );
}

export function ProductNotFound({ collectionSlug }: { collectionSlug: string }) {
  return (
    <div className="flex flex-col items-center px-4 py-24 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-500">
        <SearchX className="h-9 w-9" />
      </div>

      <h1 className="mt-6 text-3xl font-bold tracking-tight">Poster not found</h1>

      <p className="mt-2 max-w-md text-muted-foreground">
        It may have sold out for good or been moved. Have a look at the rest of the collection.
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href={`/featured-collections/${collectionSlug}`}
          className="inline-flex h-11 items-center rounded-full bg-red-500 px-6 text-sm font-semibold text-white transition hover:bg-red-600"
        >
          Back to the collection
        </Link>
        <Link
          href="/"
          className="inline-flex h-11 items-center rounded-full border px-6 text-sm font-semibold transition hover:bg-muted"
        >
          Home
        </Link>
      </div>
    </div>
  );
}
