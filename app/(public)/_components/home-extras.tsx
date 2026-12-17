import Link from "next/link";

import { ArrowUp, Gift, Package, Ruler, ShieldCheck, Sparkles } from "lucide-react";

import { OFFER, SHIPPING_AMOUNT } from "@/lib/shop";

/** How buying works, then a closing call to action. */
export function HowItWorks() {
  const steps = [
    { icon: Sparkles, title: "Pick a poster", text: "Browse collections from the worlds you love." },
    { icon: Ruler, title: "Choose a size", text: "A3 for a statement, A4 for the wall, A5 for a desk or shelf." },
    { icon: Package, title: "We print and ship", text: `Vivid prints, packed with care. Flat ₹${SHIPPING_AMOUNT} shipping per order.` },
  ];

  return (
    <section id="how-it-works" className="scroll-mt-28 px-3 pt-6 sm:px-4 sm:pt-8 md:px-6 lg:px-8">
      <div className="rounded-[2rem] bg-neutral-950 px-6 py-14 text-white sm:px-10 lg:px-14">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold uppercase tracking-widest text-red-400">How it works</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">From screen to wall in three steps</h2>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold">
            <Gift className="h-4 w-4 text-red-400" />
            Buy {OFFER.buy}, get {OFFER.free} free · mix any designs in the same size
          </span>
        </div>

        <ol className="mt-10 grid gap-6 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="rounded-3xl bg-white/5 p-6 ring-1 ring-white/10">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500 text-white">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-sm text-white/40">0{index + 1}</span>
              </div>
              <h3 className="mt-6 text-lg font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-white/60">{text}</p>
            </li>
          ))}
        </ol>

        <p className="mt-8 flex items-center gap-2 text-sm text-white/60">
          <ShieldCheck className="h-4 w-4" />
          Secure payment with Razorpay: UPI, cards, net banking and wallets.
        </p>
      </div>
    </section>
  );
}

export function ClosingCta() {
  return (
    <section className="px-3 pt-6 text-center sm:px-4 sm:pt-8 md:px-6 lg:px-8">
      <h2 className="mx-auto max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">Your walls have stories to tell.</h2>
      <p className="mx-auto mt-3 max-w-lg text-muted-foreground">Pick any five posters in the same size and the fifth one is on us.</p>
      <Link
        href="#collections"
        className="mt-6 inline-flex h-12 items-center gap-2 rounded-full bg-red-500 px-7 font-semibold text-white shadow-lg shadow-red-500/25 transition hover:bg-red-600"
      >
        Browse collections
        <ArrowUp className="h-4 w-4" />
      </Link>
    </section>
  );
}

export function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mx-auto flex max-w-5xl flex-col items-center px-4 pt-10">
        <div className="h-8 w-72 animate-pulse rounded-full bg-muted" />
        <div className="mt-6 h-14 w-full max-w-3xl animate-pulse rounded-2xl bg-muted" />
        <div className="mt-3 h-14 w-2/3 animate-pulse rounded-2xl bg-muted" />
        <div className="mt-8 flex gap-3">
          <div className="h-12 w-44 animate-pulse rounded-full bg-muted" />
          <div className="h-12 w-44 animate-pulse rounded-full bg-muted" />
        </div>
      </div>
      <div className="mt-12 flex gap-4 overflow-hidden px-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-72 w-56 shrink-0 animate-pulse rounded-[1.75rem] bg-muted even:mt-8 md:h-[24rem] md:w-72" />
        ))}
      </div>
      <div className="mt-20 grid gap-5 px-3 sm:grid-cols-2 sm:px-4 md:px-6 lg:px-8 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="aspect-[5/4] animate-pulse rounded-[1.75rem] bg-muted" />
        ))}
      </div>
    </div>
  );
}
