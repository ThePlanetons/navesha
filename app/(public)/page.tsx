import { Suspense } from "react";

import { getHomeData } from "./actions";
import CollectionsView from "./_components/collections-view";
import HeroSection from "./_components/hero-sections";
import { ClosingCta, HomeSkeleton, HowItWorks } from "./_components/home-extras";
import HomePicks from "./_components/home-picks";

async function Content() {
  // Everything for the page in one server call; the skeleton shows meanwhile.
  const result = await getHomeData();

  if (!result.ok) {
    return (
      <div className="flex flex-col items-center px-4 py-24 text-center">
        <h1 className="text-3xl font-bold tracking-tight">We&apos;ll be right back</h1>
        <p className="mt-2 max-w-md text-muted-foreground">The shop couldn&apos;t load just now. Please refresh in a moment.</p>
      </div>
    );
  }

  const home = result.data;

  return (
    <>
      <HeroSection slides={home.slides} />
      <CollectionsView categories={home.categories} collections={home.collections} />
      <HomePicks picks={home.picks} />
      <HowItWorks />
      <ClosingCta />
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Content />
    </Suspense>
  );
}
