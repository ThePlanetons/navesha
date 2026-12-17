"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useEffect, useState } from "react";

import { motion } from "framer-motion";
import { CircleUserRound, Gift, Menu, ShoppingBag, X } from "lucide-react";

import { Drawer, DrawerTrigger } from "@/components/ui/drawer";
import { useCart } from "@/contexts/cart-provider";
import { OFFER } from "@/lib/shop";
import { cn } from "@/lib/utils";

import CartDrawer from "./cart-drawer";

/** Real places only: the home page and its sections. */
const NAV = [
  { label: "Home", href: "/" },
  { label: "Collections", href: "/#collections" },
  { label: "Shop", href: "/#shop" },
  { label: "How it works", href: "/#how-it-works" },
];

/** Reads the URL (request data), so it renders inside Suspense. */
export function NavbarAtPath({ scrolled }: { scrolled: boolean }) {
  return <Navbar scrolled={scrolled} pathname={usePathname()} />;
}

/** Without a pathname (while the URL is being read) no link is highlighted. */
export default function Navbar({ scrolled, pathname = "" }: { scrolled: boolean; pathname?: string }) {
  const { cartCount } = useCart();

  const [cartOpen, setCartOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  // The section link the visitor clicked last (the URL hash isn't in pathname).
  const [hash, setHash] = useState("");

  useEffect(() => {
    const sync = () => setHash(window.location.hash);
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [pathname]);

  const active = pathname.startsWith("/featured-collections")
    ? "/#collections"
    : pathname === "/"
      ? NAV.find((item) => item.href === `/${hash}`)?.href ?? "/"
      : "";

  const iconButton = cn(
    "relative flex h-11 w-11 items-center justify-center rounded-full border transition hover:scale-105 active:scale-95",
    scrolled ? "border-black/5 bg-white/80 shadow-sm" : "border-black/5 bg-white/60 backdrop-blur-md"
  );

  return (
    <div className="flex w-full justify-center py-2.5 transition-all duration-500 md:py-3">
      <div
        className={cn(
          "relative flex items-center justify-between gap-4 px-3 py-2.5 transition-all duration-500 sm:px-4 md:px-6 lg:px-8",
          scrolled
            ? "w-[95%] rounded-full border border-white/40 bg-white/70 shadow-lg shadow-black/5 backdrop-blur-xl md:w-[90%] lg:w-[80%] lg:px-5"
            : "w-full bg-transparent"
        )}
      >
        {/* Logo */}
        <Link href="/" aria-label="Navesha home" className="relative h-8 w-32 shrink-0 md:h-11 md:w-44">
          <Image
            src="/logo/navesha_logo_transparent.png"
            alt="Navesha"
            fill
            priority
            sizes="(min-width: 768px) 176px, 128px"
            className="object-contain"
          />
        </Link>

        {/* Links */}
        <nav aria-label="Main" className="hidden items-center gap-1 rounded-full bg-neutral-100/80 p-1 md:flex">
          {NAV.map((item) => {
            const isActive = active === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setHash(item.href.slice(1))}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "relative overflow-hidden rounded-full px-4 py-2 text-[15px] font-medium transition-colors",
                  isActive ? "text-white" : "text-neutral-600 hover:text-neutral-950"
                )}
              >
                {isActive && (
                  // Drops in from the top only (no sliding between links).
                  <motion.span
                    initial={{ y: "-100%" }}
                    animate={{ y: 0 }}
                    transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                    className="absolute inset-0 rounded-full bg-red-500 shadow-sm shadow-red-500/30"
                  />
                )}
                <span className="relative">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Drawer direction="right" open={cartOpen} onOpenChange={setCartOpen}>
            <DrawerTrigger asChild>
              <button
                type="button"
                aria-label={cartCount > 0 ? `Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}` : "Cart"}
                className={iconButton}
              >
                <ShoppingBag className="h-5 w-5 text-neutral-800" />

                {cartCount > 0 && (
                  <span
                    // Re-mounts on every change, so the badge pops when something is added.
                    key={cartCount}
                    className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-semibold text-white shadow-sm ring-2 ring-white animate-in zoom-in-50 duration-300"
                  >
                    {cartCount > 99 ? "99+" : cartCount}
                  </span>
                )}
              </button>
            </DrawerTrigger>

            <CartDrawer onCheckout={() => setCartOpen(false)} />
          </Drawer>

          <Link href="/auth/login" aria-label="Account" className={cn(iconButton, "hidden sm:flex")}>
            <CircleUserRound className="h-5 w-5 text-neutral-800" />
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            className={cn(iconButton, "md:hidden")}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="absolute inset-x-0 top-full mt-2 rounded-3xl border bg-white/95 p-3 shadow-xl shadow-black/10 backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-200 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col">
              {[...NAV, { label: "Account", href: "/auth/login" }].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    setHash(item.href.startsWith("/#") ? item.href.slice(1) : "");
                    setMenuOpen(false);
                  }}
                  className={cn(
                    "rounded-2xl px-4 py-3 text-base font-medium transition",
                    active === item.href ? "bg-red-50 text-red-600" : "hover:bg-muted"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>

            <p className="mt-2 flex items-center gap-2 rounded-2xl bg-red-500 px-4 py-3 text-sm font-semibold text-white">
              <Gift className="h-4 w-4" />
              Buy {OFFER.buy}, get {OFFER.free} free · any designs, same size
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
