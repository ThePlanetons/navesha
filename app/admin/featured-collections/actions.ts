"use server";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";

import type { PopularCollection } from "./collection-form";

export type CollectionCategory = {
  id: string;
  name: string;
  slug: string;
  sort_order: number;
  is_active: boolean;
};

export type CollectionListItem = PopularCollection & {
  collection_images?: {
    image_url: string;
    image_role: string;
    sort_order: number;
  }[];
};

export type CollectionGroup = {
  /** null = collections without a (known) category. */
  category: CollectionCategory | null;
  collections: CollectionListItem[];
};

type Result =
  | { ok: true; groups: CollectionGroup[]; total: number }
  | { ok: false; error: string };

/**
 * All collections, grouped by category in the categories' sort order;
 * each group sorted by the collection's sort order. Empty categories are
 * included so admins can see them.
 */
export async function getCollectionGroups(): Promise<Result> {
  try {
    await requireAdmin();

    const [categoriesResult, collectionsResult] = await Promise.all([
      supabaseAdmin
        .from("collection_categories")
        .select("id, name, slug, sort_order, is_active")
        .order("sort_order", { ascending: true }),
      supabaseAdmin
        .from("collections")
        .select(`
          *,
          collection_categories ( name ),
          collection_images ( image_url, image_role, sort_order )
        `)
        .order("sort_order", { ascending: true }),
    ]);

    if (categoriesResult.error) throw new Error(categoriesResult.error.message);
    if (collectionsResult.error) throw new Error(collectionsResult.error.message);

    const collections = (collectionsResult.data ?? []) as CollectionListItem[];
    const categories = (categoriesResult.data ?? []) as CollectionCategory[];

    const groups: CollectionGroup[] = categories.map((category) => ({
      category,
      collections: collections.filter((c) => c.category_id === category.id),
    }));

    const known = new Set(categories.map((c) => c.id));
    const uncategorized = collections.filter((c) => !known.has(c.category_id));

    if (uncategorized.length > 0) {
      groups.push({ category: null, collections: uncategorized });
    }

    return { ok: true, groups, total: collections.length };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Something went wrong",
    };
  }
}
