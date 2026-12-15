import { cacheLife, cacheTag } from "next/cache";

import { supabaseAdmin } from "@/lib/supabase/admin";

export type PosterPrices = {
  A3: number;
  A4: number;
  A5: number;
};

/**
 * Poster prices, read on the server with the service-role client (visitors
 * cannot read poster_prices directly). Cached for a few minutes; call
 * revalidateTag("poster-prices") after changing prices to show them at once.
 *
 * Throws instead of returning zeros, so a failed read is never cached and
 * never shown as ₹0.
 */
export async function getPosterPrices(): Promise<PosterPrices> {
  "use cache";
  cacheLife("minutes");
  cacheTag("poster-prices");

  const { data, error } = await supabaseAdmin
    .from("poster_prices")
    .select("size, price");

  if (error) throw new Error(error.message);

  const prices: Partial<PosterPrices> = {};

  for (const row of data ?? []) {
    prices[row.size as keyof PosterPrices] = Number(row.price);
  }

  if (!prices.A3 || !prices.A4 || !prices.A5) {
    throw new Error("Poster prices are missing for A3, A4 or A5");
  }

  return prices as PosterPrices;
}
