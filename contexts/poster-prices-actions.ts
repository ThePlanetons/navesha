"use server";

import { getPosterPrices, PosterPrices } from "@/lib/poster-prices";

/** Fallback for when the server render could not load the prices. */
export async function loadPosterPrices(): Promise<PosterPrices | null> {
  try {
    return await getPosterPrices();
  } catch {
    return null;
  }
}
