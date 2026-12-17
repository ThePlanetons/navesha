"use server";

import { z } from "zod";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Storefront reads. Public: no sign-in needed. */

export type CartProduct = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  is_active: boolean;
  collections: { slug: string; title: string; is_active: boolean } | null;
  collection_product_images: { id: string; image_url: string; image_role: string; sort_order: number }[];
};

const skusSchema = z.array(z.string().trim().min(1).max(50)).max(100, "Your cart has too many items.");

/** The products behind the SKUs in a cart. */
export async function getCartProducts(skus: string[]) {
  return action("getCartProducts", async () => {
    const list = [...new Set(skusSchema.parse(skus))];

    if (list.length === 0) return [] as CartProduct[];

    return must(
      await supabaseAdmin
        .from("collection_products")
        .select(`
          id,
          sku,
          name,
          slug,
          is_active,
          collections ( slug, title, is_active ),
          collection_product_images (
            id,
            image_url,
            image_role,
            sort_order
          )
        `)
        .in("sku", list)
    ) as unknown as CartProduct[];
  });
}

export type StorefrontImage = {
  id: string;
  image_url: string;
  image_role: "thumbnail" | "gallery" | "zoom";
  sort_order: number;
};

export type StorefrontProduct = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description: string | null;
  /** In display order. */
  images: StorefrontImage[];
};

export type StorefrontCollection = {
  id: string;
  title: string;
  slug: string;
  category: { name: string } | null;
  /** Active products only. */
  products: StorefrontProduct[];
  /** Other active collections in the same category, for browsing on. */
  related: { id: string; title: string; slug: string }[];
};

type ProductRow = Omit<StorefrontProduct, "images"> & {
  is_active: boolean;
  collection_product_images: StorefrontImage[] | null;
};

const PRODUCT_FIELDS = `
  id,
  sku,
  name,
  slug,
  description,
  is_active,
  collection_product_images (
    id,
    image_url,
    image_role,
    sort_order
  )
`;

/** The storefront shape: images with the cover first, then in set order. */
const toStorefrontProduct = ({ collection_product_images, ...product }: ProductRow): StorefrontProduct => ({
  id: product.id,
  sku: product.sku,
  name: product.name,
  slug: product.slug,
  description: product.description,
  images: [...(collection_product_images ?? [])].sort((a, b) => {
    const cover = Number(b.image_role === "thumbnail") - Number(a.image_role === "thumbnail");
    return cover || a.sort_order - b.sort_order;
  }),
});

type CollectionRow = {
  id: string;
  title: string;
  slug: string;
  is_active: boolean;
  category_id: string | null;
  collection_categories: { name: string } | null;
  collection_products: ProductRow[];
};

/**
 * A collection by URL slug, with its active products (images in display
 * order) and its sibling collections. Hidden collections are "not found".
 */
export async function getCollectionBySlug(slug: string) {
  return action("getCollectionBySlug", async () => {
    const row = must(
      await supabaseAdmin
        .from("collections")
        .select(`
          id,
          title,
          slug,
          is_active,
          category_id,
          collection_categories ( name ),
          collection_products ( ${PRODUCT_FIELDS} )
        `)
        .eq("slug", z.string().trim().min(1).max(200).parse(slug))
        .maybeSingle()
    ) as unknown as CollectionRow | null;

    if (!row || !row.is_active) userError("We couldn't find this collection.");

    const related = row.category_id
      ? (must(
          await supabaseAdmin
            .from("collections")
            .select("id, title, slug")
            .eq("category_id", row.category_id)
            .eq("is_active", true)
            .neq("id", row.id)
            .order("sort_order", { ascending: true })
            .limit(12)
        ) as StorefrontCollection["related"])
      : [];

    const products = row.collection_products
      .filter((product) => product.is_active)
      .map(toStorefrontProduct);

    return {
      id: row.id,
      title: row.title,
      slug: row.slug,
      category: row.collection_categories,
      products,
      related,
    } satisfies StorefrontCollection;
  });
}

export type StorefrontProductDetail = {
  product: StorefrontProduct;
  collection: { id: string; title: string; slug: string; category: { name: string } | null };
  /** Other active products in the same collection. */
  more: StorefrontProduct[];
};

const slugSchema = z.string().trim().min(1).max(200);

/**
 * One active product by its slug, only within the collection in the URL
 * (and only if that collection is active), plus more from the collection.
 */
export async function getProductBySlug(collectionSlug: string, productSlug: string) {
  return action("getProductBySlug", async () => {
    const row = must(
      await supabaseAdmin
        .from("collection_products")
        .select(`
          ${PRODUCT_FIELDS},
          collections ( id, title, slug, is_active, collection_categories ( name ) )
        `)
        .eq("slug", slugSchema.parse(productSlug))
        .maybeSingle()
    ) as unknown as
      | (ProductRow & {
          collections: {
            id: string;
            title: string;
            slug: string;
            is_active: boolean;
            collection_categories: { name: string } | null;
          } | null;
        })
      | null;

    const collection = row?.collections;

    if (
      !row ||
      !row.is_active ||
      !collection ||
      !collection.is_active ||
      collection.slug !== slugSchema.parse(collectionSlug)
    ) {
      userError("We couldn't find this poster.");
    }

    const siblings = must(
      await supabaseAdmin
        .from("collection_products")
        .select(PRODUCT_FIELDS)
        .eq("collection_id", collection.id)
        .eq("is_active", true)
        .neq("id", row.id)
        .order("name", { ascending: true })
        .limit(8)
    ) as unknown as ProductRow[];

    return {
      product: toStorefrontProduct(row),
      collection: {
        id: collection.id,
        title: collection.title,
        slug: collection.slug,
        category: collection.collection_categories,
      },
      more: siblings.map(toStorefrontProduct),
    } satisfies StorefrontProductDetail;
  });
}

export type OrderConfirmation = {
  id: string;
  order_number: string;
  status: "pending" | "paid" | "processing" | "shipped" | "delivered" | "cancelled" | "failed" | "refunded";
  created_at: string;
  paid_at: string | null;
  first_name: string;
  /** Masked: only the last digits / first letter are shown on this public page. */
  phone_hint: string;
  email_hint: string | null;
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  /** When each step happened (null until reached). */
  steps: { processing: string | null; shipped: string | null; delivered: string | null };
  /** Courier and tracking, once the order has shipped. */
  tracking: { courier: string | null; number: string | null; url: string | null } | null;
  /** City-level only; the street stays private. */
  delivery: { city: string | null; state: string | null; postal_code: string | null } | null;
  items: {
    id: string;
    sku: string;
    name: string;
    size: string;
    price: number;
    quantity: number;
    image: string | null;
    href: string | null;
  }[];
};

const maskPhone = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : "••••";
};

const maskEmail = (email: string) => {
  const [name, domain] = email.split("@");
  return domain ? `${name.slice(0, 1)}•••@${domain}` : "•••";
};

/**
 * The order confirmation page's data, by order id (an unguessable UUID
 * from checkout). Personal details are masked, since the link is public.
 */
export async function getOrderConfirmation(orderId: string) {
  return action("getOrderConfirmation", async () => {
    const id = z.string().uuid("We couldn't find this order.").parse(orderId);

    const order = must(
      await supabaseAdmin
        .from("orders")
        .select(`
          id,
          order_number,
          status,
          created_at,
          paid_at,
          first_name,
          email,
          phone,
          subtotal,
          shipping_amount,
          total,
          order_items ( id, product_sku, product_name, size, price, quantity ),
          order_addresses ( city, state, postal_code )
        `)
        .eq("id", id)
        .maybeSingle()
    ) as {
      id: string;
      order_number: string;
      status: OrderConfirmation["status"];
      created_at: string;
      paid_at: string | null;
      first_name: string;
      email: string | null;
      phone: string;
      subtotal: number | string;
      shipping_amount: number | string;
      total: number | string;
      order_items: { id: string; product_sku: string; product_name: string; size: string; price: number | string; quantity: number }[];
      order_addresses: { city: string | null; state: string | null; postal_code: string | null }[] | { city: string | null; state: string | null; postal_code: string | null } | null;
    } | null;

    if (!order) userError("We couldn't find this order.");

    // Photos and links for the items, where the posters still exist.
    const skus = [...new Set(order.order_items.map((item) => item.product_sku))];
    const products = skus.length
      ? (must(
          await supabaseAdmin
            .from("collection_products")
            .select(`sku, slug, is_active, collections ( slug ), collection_product_images ( image_url, image_role, sort_order )`)
            .in("sku", skus)
        ) as unknown as {
          sku: string;
          slug: string;
          is_active: boolean;
          collections: { slug: string } | null;
          collection_product_images: { image_url: string; image_role: string; sort_order: number }[];
        }[])
      : [];

    const items = order.order_items.map((item) => {
      const product = products.find((p) => p.sku === item.product_sku);
      const cover = product
        ? [...product.collection_product_images].sort(
            (a, b) =>
              Number(b.image_role === "thumbnail") - Number(a.image_role === "thumbnail") ||
              a.sort_order - b.sort_order
          )[0]?.image_url ?? null
        : null;

      return {
        id: item.id,
        sku: item.product_sku,
        name: item.product_name,
        size: item.size,
        price: Number(item.price),
        quantity: item.quantity,
        image: cover,
        href:
          product?.is_active && product.collections
            ? `/featured-collections/${product.collections.slug}/${product.slug}`
            : null,
      };
    });

    // Fulfilment details live in columns added by 07_order_fulfilment.sql;
    // if they aren't there yet the page still works, just without tracking.
    const { data: fulfilment } = (await supabaseAdmin
      .from("orders")
      .select("courier, tracking_number, tracking_url, processing_at, shipped_at, delivered_at")
      .eq("id", id)
      .maybeSingle()) as {
      data: {
        courier: string | null;
        tracking_number: string | null;
        tracking_url: string | null;
        processing_at: string | null;
        shipped_at: string | null;
        delivered_at: string | null;
      } | null;
    };

    const shipped = ["shipped", "delivered"].includes(order.status);
    const tracking =
      shipped && fulfilment && (fulfilment.courier || fulfilment.tracking_number || fulfilment.tracking_url)
        ? { courier: fulfilment.courier, number: fulfilment.tracking_number, url: fulfilment.tracking_url }
        : null;

    const gross = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const subtotal = Number(order.subtotal);
    const address = Array.isArray(order.order_addresses) ? order.order_addresses[0] ?? null : order.order_addresses;

    return {
      id: order.id,
      order_number: order.order_number,
      status: order.status,
      created_at: order.created_at,
      paid_at: order.paid_at,
      first_name: order.first_name,
      phone_hint: maskPhone(order.phone),
      email_hint: order.email ? maskEmail(order.email) : null,
      subtotal: gross,
      discount: Math.max(0, gross - subtotal),
      shipping: Number(order.shipping_amount),
      total: Number(order.total),
      steps: {
        processing: fulfilment?.processing_at ?? null,
        shipped: fulfilment?.shipped_at ?? null,
        delivered: fulfilment?.delivered_at ?? null,
      },
      tracking,
      delivery: address,
      items,
    } satisfies OrderConfirmation;
  });
}

export type HomeCollection = {
  id: string;
  title: string;
  slug: string;
  category_id: string | null;
  /** Cover first, then gallery, in set order. */
  images: string[];
  posters: number;
};

export type HomeData = {
  slides: { id: string; image_url: string }[];
  categories: { id: string; name: string }[];
  collections: HomeCollection[];
  /** A few posters to shop straight from the home page. */
  picks: (StorefrontProduct & { collectionSlug: string })[];
  totals: { posters: number; collections: number };
};

/** Everything the home page shows, active items only, in one call. */
export async function getHomeData() {
  return action("getHomeData", async () => {
    const [slides, categories, collections] = await Promise.all([
      supabaseAdmin
        .from("hero_slides")
        .select("id, image_url")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .then(must),
      supabaseAdmin
        .from("collection_categories")
        .select("id, name")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .then(must),
      supabaseAdmin
        .from("collections")
        .select(`
          id,
          title,
          slug,
          category_id,
          sort_order,
          collection_images ( image_url, image_role, sort_order ),
          collection_products ( ${PRODUCT_FIELDS} )
        `)
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .then(must),
    ]);

    type Row = {
      id: string;
      title: string;
      slug: string;
      category_id: string | null;
      collection_images: { image_url: string; image_role: string; sort_order: number }[] | null;
      collection_products: ProductRow[] | null;
    };

    const activeCategories = new Set((categories as { id: string }[]).map((c) => c.id));

    const rows = (collections as unknown as Row[]).filter(
      // A collection under a hidden category stays hidden too.
      (row) => !row.category_id || activeCategories.has(row.category_id)
    );

    const homeCollections: HomeCollection[] = rows.map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      category_id: row.category_id,
      images: [...(row.collection_images ?? [])]
        .sort(
          (a, b) =>
            Number(b.image_role === "thumbnail") - Number(a.image_role === "thumbnail") ||
            a.sort_order - b.sort_order
        )
        .map((image) => image.image_url),
      posters: (row.collection_products ?? []).filter((p) => p.is_active).length,
    }));

    // One or two posters from each collection, so picks are varied.
    const picks = rows
      .flatMap((row) =>
        (row.collection_products ?? [])
          .filter((p) => p.is_active && (p.collection_product_images?.length ?? 0) > 0)
          .slice(0, 2)
          .map((p) => ({ ...toStorefrontProduct(p), collectionSlug: row.slug }))
      )
      .slice(0, 8);

    return {
      slides: slides as HomeData["slides"],
      categories: categories as HomeData["categories"],
      collections: homeCollections,
      picks,
      totals: {
        posters: homeCollections.reduce((sum, c) => sum + c.posters, 0),
        collections: homeCollections.filter((c) => c.posters > 0).length,
      },
    } satisfies HomeData;
  });
}
