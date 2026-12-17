"use server";

import { action, must } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";

import type { CollectionOption } from "../featured-collections/[slug]/_components/collection-product-form";
import type { AdminProduct } from "./_components/admin-product-card";

/**
 * Every product with its collection (its tag) and images, plus all
 * collections for the tag picker and filter, in one call.
 */
export async function getAllProducts() {
  return action("getAllProducts", async () => {
    await requireAdmin();

    const [products, collections] = await Promise.all([
      supabaseAdmin
        .from("collection_products")
        .select(`
          *,
          collections ( id, title, slug ),
          collection_product_images ( image_url, image_role, sort_order )
        `)
        .order("name", { ascending: true })
        .then(must),
      supabaseAdmin
        .from("collections")
        .select("id, title")
        .order("title", { ascending: true })
        .then(must),
    ]);

    return {
      products: (products ?? []) as AdminProduct[],
      collections: (collections ?? []) as CollectionOption[],
    };
  });
}
