"use server";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";

import type { PopularCollection } from "../collection-form";
import type { CollectionProduct } from "./_components/collection-product-form";

type Result =
  | { ok: true; collection: PopularCollection; products: CollectionProduct[] }
  | { ok: false; error: string };

/**
 * The collection, its products and each product's images, in one query.
 */
export async function getCollectionWithProducts(slug: string): Promise<Result> {
  try {
    await requireAdmin();

    const { data, error } = await supabaseAdmin
      .from("collections")
      .select(`
        *,
        collection_products (
          *,
          collection_product_images (
            image_url,
            image_role,
            sort_order
          )
        )
      `)
      .eq("slug", slug)
      .single();

    if (error || !data) throw new Error("Collection not found");

    const { collection_products: products, ...collection } = data;

    return {
      ok: true,
      collection: collection as PopularCollection,
      products: (products ?? []) as CollectionProduct[],
    };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Something went wrong",
    };
  }
}
