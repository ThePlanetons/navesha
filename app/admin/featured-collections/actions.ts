"use server";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { nextSortOrder } from "@/lib/supabase/sort-order";

import type { PopularCollection } from "./collection-form";
import {
  categorySchema,
  collectionSchema,
  type CategoryInput,
  type CollectionInput,
} from "./schemas";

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

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export async function getCategories() {
  return action("getCategories", async () => {
    await requireAdmin();

    return must(
      await supabaseAdmin
        .from("collection_categories")
        .select("id, name, slug, sort_order, is_active")
        .order("sort_order", { ascending: true })
    ) as CollectionCategory[];
  });
}

export async function saveCategory(id: string | null, input: CategoryInput) {
  return action(
    "saveCategory",
    async () => {
      await requireAdmin();

      const values = categorySchema.parse(input);

      const query = id
        ? supabaseAdmin.from("collection_categories").update(values).eq("id", id)
        : supabaseAdmin.from("collection_categories").insert({
            ...values,
            sort_order: await nextSortOrder("collection_categories"),
          });

      return must(await query.select().single()) as CollectionCategory;
    },
    id ? "Category updated" : "Category created"
  );
}

export async function deleteCategory(id: string) {
  return action(
    "deleteCategory",
    async () => {
      await requireAdmin();

      const { count } = await supabaseAdmin
        .from("collections")
        .select("id", { count: "exact", head: true })
        .eq("category_id", id);

      if (count) {
        userError(
          `This category still has ${count} ${count === 1 ? "collection" : "collections"}. Move or delete them first.`
        );
      }

      must(await supabaseAdmin.from("collection_categories").delete().eq("id", id));
    },
    "Category deleted"
  );
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

/**
 * All collections, grouped by category in the categories' sort order;
 * each group sorted by the collection's sort order. Empty categories are
 * included so admins can see them.
 */
export async function getCollectionGroups() {
  return action("getCollectionGroups", async () => {
    await requireAdmin();

    const [categories, collections] = await Promise.all([
      supabaseAdmin
        .from("collection_categories")
        .select("id, name, slug, sort_order, is_active")
        .order("sort_order", { ascending: true })
        .then(must),
      supabaseAdmin
        .from("collections")
        .select(`
          *,
          collection_categories ( name ),
          collection_images ( image_url, image_role, sort_order )
        `)
        .order("sort_order", { ascending: true })
        .then(must),
    ]);

    const items = (collections ?? []) as CollectionListItem[];
    const known = (categories ?? []) as CollectionCategory[];

    const groups: CollectionGroup[] = known.map((category) => ({
      category,
      collections: items.filter((c) => c.category_id === category.id),
    }));

    const knownIds = new Set(known.map((c) => c.id));
    const uncategorized = items.filter((c) => !knownIds.has(c.category_id));

    if (uncategorized.length > 0) {
      groups.push({ category: null, collections: uncategorized });
    }

    return { groups, total: items.length };
  });
}

/**
 * Three letters that start every product SKU in a collection, e.g.
 * "Marvel Heroes" -> "MH" + a random letter from the rest of the title.
 */
function skuPrefix(title: string) {
  const words = title.split(/[\s-]+/).filter(Boolean);

  const first = words[0]?.[0]?.toUpperCase() || "X";
  const second = words[1]?.[0]?.toUpperCase() || words[0]?.[1]?.toUpperCase() || "X";

  const rest = title
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .split("")
    .filter((char) => char !== first && char !== second);

  const third = rest[Math.floor(Math.random() * rest.length)] || "X";

  return `${first}${second}${third}`;
}

export async function saveCollection(id: string | null, input: CollectionInput) {
  return action(
    "saveCollection",
    async () => {
      await requireAdmin();

      const values = collectionSchema.parse(input);

      const query = id
        ? supabaseAdmin.from("collections").update(values).eq("id", id)
        : supabaseAdmin
            .from("collections")
            .insert({
              ...values,
              sku_prefix: skuPrefix(values.title),
              sort_order: await nextSortOrder("collections"),
            });

      return must(await query.select().single()) as PopularCollection;
    },
    id ? "Collection updated" : "Collection created"
  );
}
