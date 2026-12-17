/**
 * Store rules shared by the storefront pages and the checkout server code,
 * so what the cart shows is exactly what checkout charges.
 */

/** Flat shipping charge per order, in rupees. */
export const SHIPPING_AMOUNT = 100;

/**
 * Buy 4, get 1 free, counted per size across any designs: every 5th A3
 * poster in the order is free (and the same for A4 and A5 separately).
 */
export const OFFER = { buy: 4, free: 1 };

export const OFFER_GROUP = OFFER.buy + OFFER.free;

/** Free posters among `count` posters of one size. */
export const freePosters = (count: number) => Math.floor(count / OFFER_GROUP) * OFFER.free;

/** How many more posters of a size unlock the next free one. */
export const postersToNextFree = (count: number) => OFFER_GROUP - (count % OFFER_GROUP);

/** The "was" price shown struck through next to the real price. */
export const comparePrice = (price: number) => Math.round(price * 1.5);

export type PricedLine = { size: string; quantity: number; price: number };

export type SizeOffer = {
  size: string;
  /** Posters of this size in the order, across all designs. */
  count: number;
  free: number;
  toNextFree: number;
  /** Price of one poster in this size (all designs cost the same per size). */
  price: number;
};

/** Per-size offer progress for an order, in size order (A3, A4, A5). */
export function offerBySize(lines: PricedLine[]): SizeOffer[] {
  const bySize = new Map<string, SizeOffer>();

  for (const line of lines) {
    const entry = bySize.get(line.size) ?? { size: line.size, count: 0, free: 0, toNextFree: 0, price: line.price };
    entry.count += line.quantity;
    bySize.set(line.size, entry);
  }

  return [...bySize.values()]
    .map((entry) => ({ ...entry, free: freePosters(entry.count), toNextFree: postersToNextFree(entry.count) }))
    .sort((a, b) => a.size.localeCompare(b.size));
}

/** Order totals for cart lines, in rupees. */
export function orderTotals(lines: PricedLine[]) {
  const sizes = offerBySize(lines);

  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const discount = sizes.reduce((sum, size) => sum + size.price * size.free, 0);
  const items = lines.reduce((sum, line) => sum + line.quantity, 0);
  const shipping = lines.length > 0 ? SHIPPING_AMOUNT : 0;

  return { items, subtotal, discount, shipping, total: subtotal - discount + shipping, sizes };
}
