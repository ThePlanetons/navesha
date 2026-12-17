"use client";

import Image from "next/image";
import Link from "next/link";

import { useEffect, useState } from "react";

import { ArrowUp, Clock, Gift, Lock, Mail } from "lucide-react";

import { OFFER } from "@/lib/shop";

const SHOP_LINKS = [
  { label: "Home", href: "/" },
  { label: "Collections", href: "/#collections" },
  { label: "Shop posters", href: "/#shop" },
  { label: "How it works", href: "/#how-it-works" },
  { label: "Checkout", href: "/checkout" },
];

const SUPPORT_EMAIL = "support@navesha.com";

export default function Footer() {
  // Set in the browser, so the page can be cached across years.
  const [year, setYear] = useState<number>();

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <footer className="px-3 pb-6 pt-10 sm:px-4 md:px-6 lg:px-8 print:hidden">
      <div className="overflow-hidden rounded-[2rem] bg-neutral-950 text-white">
        {/* Offer band */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-red-500 to-rose-500 px-6 py-5 sm:px-10">
          <p className="flex items-center gap-3 text-lg font-semibold">
            <Gift className="h-5 w-5" />
            Buy {OFFER.buy}, get {OFFER.free} free · mix any designs in the same size
          </p>
          <Link
            href="/#collections"
            className="inline-flex h-10 items-center rounded-full bg-white px-5 text-sm font-semibold text-red-600 transition hover:bg-white/90"
          >
            Shop now
          </Link>
        </div>

        <div className="grid gap-10 px-6 py-12 sm:px-10 md:grid-cols-[1.4fr_1fr_1fr]">
          {/* Brand */}
          <div className="max-w-sm">
            <div className="inline-flex rounded-2xl bg-white px-4 py-3">
              <Image src="/logo/navesha_logo_transparent.png" alt="Navesha" width={150} height={42} className="h-9 w-auto" />
            </div>
            <p className="mt-5 text-sm leading-6 text-white/60">
              Posters that bring your favourite stories, characters and moments to life, printed in A3, A4 and A5 to fit every
              wall, desk and shelf.
            </p>
          </div>

          {/* Shop */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-white/40">Shop</h3>
            <ul className="mt-4 space-y-3 text-sm">
              {SHOP_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-white/75 transition hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Help */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-widest text-white/40">Help</h3>
            <ul className="mt-4 space-y-4 text-sm">
              <li>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-3 text-white/75 transition hover:text-white">
                  <Mail className="h-4 w-4 shrink-0 text-red-400" />
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li className="flex items-center gap-3 text-white/75">
                <Clock className="h-4 w-4 shrink-0 text-red-400" />
                Mon – Fri, 9:00 AM – 6:00 PM IST
              </li>
              <li className="text-white/50">Questions about an order? Include your order number and we&apos;ll find it straight away.</li>
            </ul>
          </div>
        </div>

        {/* Bottom */}
        <div className="flex flex-col items-center justify-between gap-4 border-t border-white/10 px-6 py-6 text-sm text-white/50 sm:px-10 md:flex-row">
          <p>© {year ?? ""} Navesha. All rights reserved.</p>

          <p className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5" />
            Secure payments by Razorpay · UPI, cards, net banking, wallets
          </p>

          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            Back to top
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-muted-foreground">Made with <span className="text-red-500">❤</span> by The Planet 9</p>
    </footer>
  );
}
