/** Shared storefront pieces for collection and product pages. */

export type PosterSize = "A3" | "A4" | "A5";

export const POSTER_SIZES: PosterSize[] = ["A3", "A4", "A5"];

export { comparePrice, OFFER, SHIPPING_AMOUNT } from "@/lib/shop";

/** Paper size of each poster, for the size picker. */
export const SIZE_DETAILS: Record<PosterSize, { mm: string; cm: string; inches: string; note: string }> = {
  A3: { mm: "297 × 420 mm", cm: "29.7 × 42 cm", inches: "11.7 × 16.5 in", note: "Large" },
  A4: { mm: "210 × 297 mm", cm: "21 × 29.7 cm", inches: "8.3 × 11.7 in", note: "Medium" },
  A5: { mm: "148 × 210 mm", cm: "14.8 × 21 cm", inches: "5.8 × 8.3 in", note: "Small" },
};
