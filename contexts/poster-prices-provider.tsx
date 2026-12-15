// contexts/poster-prices-provider.tsx

"use client";

import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";

import type { PosterPrices } from "@/lib/poster-prices";

import { loadPosterPrices } from "./poster-prices-actions";

export type { PosterPrices };

type PosterPricesContextType = {
  prices: PosterPrices;
  /** False until real prices are known; prices are 0 meanwhile. */
  ready: boolean;
  refreshPrices: () => Promise<void>;
};

const EMPTY_PRICES: PosterPrices = {
  A3: 0,
  A4: 0,
  A5: 0,
};

const PosterPricesContext = createContext<PosterPricesContextType | null>(null);

export function PosterPricesProvider({
  initialPrices,
  children,
}: {
  /** Loaded by the server layout, so the first render already has prices. */
  initialPrices: PosterPrices | null;
  children: ReactNode;
}) {
  const [prices, setPrices] = useState<PosterPrices | null>(initialPrices);

  const refreshPrices = useCallback(async () => {
    const latest = await loadPosterPrices();

    if (latest) setPrices(latest);
  }, []);

  // Only if the server render failed to load them: try again, a few times.
  useEffect(() => {
    if (prices) return;

    let attempt = 0;
    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;

    const retry = async () => {
      const latest = await loadPosterPrices();

      if (cancelled) return;

      if (latest) {
        setPrices(latest);
      } else if (++attempt < 4) {
        timer = setTimeout(retry, 1000 * 2 ** attempt);
      }
    };

    retry();

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [prices]);

  return (
    <PosterPricesContext.Provider
      value={{
        prices: prices ?? EMPTY_PRICES,
        ready: !!prices,
        refreshPrices,
      }}
    >
      {children}
    </PosterPricesContext.Provider>
  );
}

export function usePosterPrices() {
  const context = useContext(PosterPricesContext);

  if (!context) {
    throw new Error(
      "usePosterPrices must be used inside PosterPricesProvider"
    );
  }

  return context;
}
