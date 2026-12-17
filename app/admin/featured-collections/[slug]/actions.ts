"use server";

import { z } from "zod";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { removeImages } from "@/lib/supabase/storage";

import type { PopularCollection } from "../collection-form";
import { productSchema, type ProductInput } from "../schemas";
import type { CollectionProduct } from "./_components/collection-product-form";

const idSchema = z.string().uuid("This item no longer exists. Refresh the page.");

/** The collection, its products and each product's images, in one query. */
export async function getCollectionWithProducts(slug: string) {
  return action("getCollectionWithProducts", async () => {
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
      .maybeSingle();

    if (error) throw error;
    if (!data) userError("This collection doesn't exist. It may have been renamed or deleted.");

    const { collection_products: products, ...collection } = data;

    return {
      collection: collection as PopularCollection,
      products: (products ?? []) as CollectionProduct[],
    };
  });
}

/**
 * The next SKU in a collection: its prefix and the highest number so far
 * plus one ("MHX-004"). Looks at every product with that prefix, including
 * ones moved to another collection, so a number is never handed out twice.
 */
async function nextSku(collectionId: string) {
  const collection = must(
    await supabaseAdmin
      .from("collections")
      .select("sku_prefix")
      .eq("id", collectionId)
      .maybeSingle()
  );

  if (!collection) userError("This collection no longer exists. Refresh the page.");

  const rows = must(
    await supabaseAdmin
      .from("collection_products")
      .select("sku")
      .like("sku", `${collection.sku_prefix}-%`)
  ) as { sku: string | null }[];

  const highest = Math.max(
    0,
    ...rows.map((row) => Number(row.sku?.split("-").pop()) || 0)
  );

  return `${collection.sku_prefix}-${String(highest + 1).padStart(3, "0")}`;
}

export async function saveProduct(
  collectionId: string,
  productId: string | null,
  input: ProductInput
) {
  return action(
    "saveProduct",
    async () => {
      await requireAdmin();

      const values = productSchema.parse(input);
      const collection_id = idSchema.parse(collectionId);

      if (productId) {
        // The SKU stays as it is, even when the product moves to another
        // collection: orders refer to products by SKU.
        return must(
          await supabaseAdmin
            .from("collection_products")
            .update({ ...values, collection_id })
            .eq("id", idSchema.parse(productId))
            .select()
            .single()
        ) as CollectionProduct;
      }

      return must(
        await supabaseAdmin
          .from("collection_products")
          .insert({ ...values, collection_id, sku: await nextSku(collection_id) })
          .select()
          .single()
      ) as CollectionProduct;
    },
    productId ? "Product updated" : "Product created"
  );
}

/** Deletes a product with its images and their files. */
export async function deleteProduct(productId: string) {
  return action(
    "deleteProduct",
    async () => {
      await requireAdmin();

      const id = idSchema.parse(productId);

      const images = must(
        await supabaseAdmin
          .from("collection_product_images")
          .delete()
          .eq("product_id", id)
          .select("image_url")
      ) as { image_url: string }[];

      must(await supabaseAdmin.from("collection_products").delete().eq("id", id));

      await removeImages(images.map((image) => image.image_url));
    },
    "Product deleted"
  );
}
