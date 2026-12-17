"use client";

import { useEffect, useMemo, useState } from "react";

import { type PosterSize, useCart } from "@/contexts/cart-provider";
import { usePosterPrices } from "@/contexts/poster-prices-provider";
import { runAction } from "@/lib/actions/run-action";
import { orderTotals } from "@/lib/shop";

import { type CartProduct, getCartProducts } from "../actions";

export type CartLine = {
  sku: string;
  size: PosterSize;
  quantity: number;
  name: string;
  image: string | null;
  /** Product page, when the product can still be shown. */
  href: string | null;
  price: number;
  lineTotal: number;
  /** Removed or hidden since it was added: can't be bought. */
  unavailable: boolean;
};

const coverOf = (product: CartProduct) =>
  [...(product.collection_product_images ?? [])].sort(
    (a, b) =>
      Number(b.image_role === "thumbnail") - Number(a.image_role === "thumbnail") ||
      a.sort_order - b.sort_order
  )[0]?.image_url ?? null;

/**
 * The cart with product details, prices and totals, calculated with the
 * same rules checkout charges by (lib/shop). Used by the cart and checkout.
 */
export function useCartDetails() {
  const { cart, hydrated } = useCart();
  const { prices, ready } = usePosterPrices();

  // Products, tagged with the set of SKUs they were loaded for.
  const [loaded, setLoaded] = useState<{ key: string; products: CartProduct[] } | null>(null);
  const [failed, setFailed] = useState(false);

  // Refetch only when the set of posters changes, not on quantity changes.
  const skuKey = useMemo(() => [...new Set(cart.map((item) => item.sku))].sort().join(","), [cart]);

  useEffect(() => {
    const skus = skuKey ? skuKey.split(",") : [];

    if (skus.length === 0) {
      setLoaded({ key: "", products: [] });
      return;
    }

    let current = true;

    runAction(() => getCartProducts(skus), { quietError: true }).then((result) => {
      if (!current) return;

      setFailed(!result.ok);
      if (result.ok) setLoaded({ key: skuKey, products: result.data });
    });

    // A newer cart wins over an older, slower request.
    return () => {
      current = false;
    };
  }, [skuKey]);

  const lines = useMemo<CartLine[]>(() => {
    if (!loaded) return [];

    // Just after a new poster is added its details are still loading:
    // leave it out for a moment rather than call it unavailable.
    const current = loaded.key === skuKey;

    return cart.flatMap((item) => {
      const product = loaded.products.find((p) => p.sku === item.sku);

      if (!product && !current) return [];

      const unavailable = !product || !product.is_active || product.collections?.is_active === false;
      const price = prices[item.size];

      return [{
        sku: item.sku,
        size: item.size,
        quantity: item.quantity,
        name: product?.name ?? "Poster no longer available",
        image: product ? coverOf(product) : null,
        href:
          product && !unavailable && product.collections
            ? `/featured-collections/${product.collections.slug}/${product.slug}`
            : null,
        price,
        lineTotal: price * item.quantity,
        unavailable,
      }];
    });
  }, [cart, loaded, skuKey, prices]);

  const totals = useMemo(() => orderTotals(lines.filter((line) => !line.unavailable)), [lines]);

  return {
    lines,
    totals,
    /** True until products (and prices) are known. */
    loading:
      !hydrated ||
      (cart.length > 0 && !failed && (!ready || (lines.length === 0 && loaded?.key !== skuKey))),
    failed,
    hasUnavailable: lines.some((line) => line.unavailable),
  };
}
