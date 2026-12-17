import Image from "next/image";
import Link from "next/link";

import { ArrowDown, Gift, Sparkles } from "lucide-react";

import { OFFER } from "@/lib/shop";

import type { HomeData } from "../actions";

type HeroProps = {
  slides: HomeData["slides"];
};

export default function HeroSection({ slides }: HeroProps) {
  // The strip scrolls by half its width, so it shows the slides twice for a seamless loop.
  const strip = slides.length > 0 ? [...slides, ...slides] : [];


  return (
    <section className="relative overflow-hidden">
      {/* Soft brand glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[60rem] -translate-x-1/2 rounded-full bg-gradient-to-b from-red-100/70 via-rose-50/40 to-transparent blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 pt-3 text-center sm:pt-6">
        {/* Two lines on desktop: the size follows the screen width so line two always fits. */}
        <h1 className="mx-auto text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl md:text-6xl lg:text-[clamp(2.5rem,4.2vw,3.85rem)]">
          <span className="lg:block lg:whitespace-nowrap">The art of human expression.</span>{" "}
          <span className="lg:block lg:whitespace-nowrap">
            <span className="bg-gradient-to-r from-red-500 to-rose-500 bg-clip-text pr-1 font-serif italic font-normal text-transparent">
              Uncover the stories
            </span>{" "}
            behind the poster.
          </span>
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-base text-muted-foreground sm:text-lg lg:max-w-none lg:whitespace-nowrap">
          Iconic movies, anime, games and heroes, printed in vivid colour for your walls, desk and shelf.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="#collections"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-red-500 px-7 font-semibold text-white shadow-lg shadow-red-500/25 transition hover:bg-red-600 active:scale-[0.98]"
          >
            Shop collections
            <ArrowDown className="h-4 w-4" />
          </Link>
          <span className="inline-flex h-12 items-center gap-2 rounded-full border bg-white/70 px-5 text-sm font-semibold backdrop-blur">
            <Gift className="h-4 w-4 text-red-500" />
            Buy {OFFER.buy}, get {OFFER.free} free
          </span>
          <span className="inline-flex h-12 items-center gap-2 rounded-full border bg-white/70 px-5 text-sm font-semibold backdrop-blur">
            <Sparkles className="h-4 w-4 text-red-500" />
            Premium prints in A3, A4 and A5
          </span>
        </div>
      </div>

      {/* Poster strip, curved like a cinema screen: the top and bottom edges
          bow inward, so the posters look taller at the sides than in the middle. */}
      {strip.length > 0 && (
        <div className="relative mt-4 overflow-hidden sm:mt-5">
          <div className="flex w-max animate-scroll gap-4 will-change-transform">
            {strip.map((slide, i) => (
              <div
                key={`${slide.id}-${i}`}
                className="relative h-80 w-60 shrink-0 overflow-hidden bg-muted md:h-[26rem] md:w-80 lg:h-[32rem] lg:w-[22rem]"
              >
                <Image
                  src={slide.image_url}
                  alt=""
                  fill
                  priority={i < 5}
                  // The original files, untouched: the browser scales them down itself.
                  className="object-cover"
                />
              </div>
            ))}
          </div>

          {/* The screen's curve: page-coloured arcs over the top and bottom edges. */}
          <div
            aria-hidden
            className="pointer-events-none absolute -top-8 left-1/2 h-16 w-[106%] -translate-x-1/2 rounded-[50%] bg-background md:-top-10 md:h-20 lg:-top-12 lg:h-24"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-8 left-1/2 h-16 w-[106%] -translate-x-1/2 rounded-[50%] bg-background md:-bottom-10 md:h-20 lg:-bottom-12 lg:h-24"
          />

          {/* Soft fade at the sides */}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background/80 to-transparent md:w-14" />
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background/80 to-transparent md:w-14" />
        </div>
      )}
    </section>
  );
}
