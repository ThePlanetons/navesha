"use client";

import Image from "next/image";
import Link from "next/link";

import { useState } from "react";

import { ArrowUpRight, LayoutGrid } from "lucide-react";

import type { HomeCollection, HomeData } from "../actions";
import PillTabs from "./pill-tabs";

const ALL = "all";

export default function CollectionsView({
  categories,
  collections,
}: {
  categories: HomeData["categories"];
  collections: HomeCollection[];
}) {
  // Only categories that have something in them get a tab.
  const tabs = [
    { label: "All", value: ALL },
    ...categories
      .filter((category) => collections.some((c) => c.category_id === category.id))
      .map((category) => ({ label: category.name, value: category.id })),
  ];

  const [active, setActive] = useState(ALL);

  const shown = active === ALL ? collections : collections.filter((c) => c.category_id === active);

  return (
    <section id="collections" className="scroll-mt-28 px-3 pt-6 sm:px-4 sm:pt-8 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-red-500">Collections</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Find your universe</h2>
        </div>
        <p className="text-sm text-muted-foreground lg:whitespace-nowrap">
          Every collection is a set of posters from one world. Open one to see them all.
        </p>
      </div>

      {tabs.length > 2 && (
        <div className="mt-6 overflow-x-auto pb-1 no-scrollbar">
          <PillTabs items={tabs} value={active} onChange={setActive} size="md" id="home-collections" />
        </div>
      )}

      {shown.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed px-6 py-16 text-center">
          <LayoutGrid className="h-8 w-8 text-muted-foreground" />
          <p className="mt-4 text-lg font-semibold">New collections are on the way</p>
          <p className="mt-1 text-sm text-muted-foreground">Check back soon.</p>
        </div>
      ) : (
        <div className="mt-8 grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((collection, index) => (
            <CollectionCard key={collection.id} collection={collection} priority={index < 3} />
          ))}
        </div>
      )}
    </section>
  );
}

function CollectionCard({ collection, priority }: { collection: HomeCollection; priority: boolean }) {
  const [cover, second, third] = collection.images;
  const soon = collection.posters === 0;

  const tile = (src: string | undefined, className: string, sizes: string, alt = "") => (
    <div className={`relative overflow-hidden bg-muted ${className}`}>
      {src && (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority && alt !== ""}
          className="object-cover transition duration-700 ease-out group-hover:scale-[1.05]"
        />
      )}
    </div>
  );

  return (
    <Link href={`/featured-collections/${collection.slug}`} className="group block focus-visible:outline-none">
      <div className="grid aspect-[5/4] grid-cols-3 grid-rows-2 gap-1.5 overflow-hidden rounded-[1.75rem] ring-1 ring-black/5 transition group-hover:shadow-xl group-hover:shadow-black/5 group-focus-visible:ring-2 group-focus-visible:ring-red-500">
        {second || third ? (
          <>
            {tile(cover, "col-span-2 row-span-2", "(max-width: 640px) 66vw, 22vw", collection.title)}
            {tile(second, "", "(max-width: 640px) 33vw, 11vw")}
            {tile(third ?? second, "", "(max-width: 640px) 33vw, 11vw")}
          </>
        ) : (
          tile(cover, "col-span-3 row-span-2", "(max-width: 640px) 100vw, 33vw", collection.title)
        )}
      </div>

      <div className="mt-4 flex items-center justify-between gap-4 px-1">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-bold tracking-tight group-hover:text-red-600">{collection.title}</h3>
          <p className="text-sm text-muted-foreground">
            {soon ? "Coming soon" : `${collection.posters} ${collection.posters === 1 ? "poster" : "posters"}`}
          </p>
        </div>

        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition group-hover:border-red-500 group-hover:bg-red-500 group-hover:text-white">
          <ArrowUpRight className="h-5 w-5 transition group-hover:rotate-45" />
        </span>
      </div>
    </Link>
  );
}
