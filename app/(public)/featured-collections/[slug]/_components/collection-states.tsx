import Link from "next/link";

import { Compass } from "lucide-react";

/** Shown at once while a collection loads, in the shape of the real page. */
export function CollectionSkeleton() {
  return (
    <div className="px-3 pb-16 sm:px-4 md:px-6 lg:px-8" aria-busy="true" aria-label="Loading collection">
      <div className="h-4 w-48 animate-pulse rounded-full bg-muted" />

      <div className="mt-6 space-y-3">
        <div className="h-11 w-72 max-w-full animate-pulse rounded-2xl bg-muted" />
        <div className="h-5 w-56 animate-pulse rounded-full bg-muted" />
      </div>

      <div className="mt-6 h-14 animate-pulse rounded-2xl bg-muted/70" />

      <div className="mt-6 flex flex-wrap gap-3">
        <div className="h-11 w-full animate-pulse rounded-full bg-muted sm:w-80" />
        <div className="h-11 w-44 animate-pulse rounded-full bg-muted" />
        <div className="h-11 w-44 animate-pulse rounded-full bg-muted sm:ml-auto" />
      </div>

      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, index) => (
          <div key={index}>
            <div className="aspect-[4/5] animate-pulse rounded-[1.75rem] bg-muted" />
            <div className="mt-4 h-4 w-3/4 animate-pulse rounded-full bg-muted" />
            <div className="mt-3 flex justify-between">
              <div className="h-6 w-20 animate-pulse rounded-full bg-muted" />
              <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
            </div>
            <div className="mt-3 h-11 animate-pulse rounded-full bg-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function CollectionNotFound() {
  return (
    <div className="flex flex-col items-center px-4 py-24 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-red-50 text-red-500">
        <Compass className="h-9 w-9" />
      </div>

      <h1 className="mt-6 text-3xl font-bold tracking-tight">Collection not found</h1>

      <p className="mt-2 max-w-md text-muted-foreground">
        It may have been renamed or taken down. Plenty more posters are waiting on the home page.
      </p>

      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center rounded-full bg-red-500 px-6 text-sm font-semibold text-white transition hover:bg-red-600"
      >
        Browse collections
      </Link>
    </div>
  );
}
