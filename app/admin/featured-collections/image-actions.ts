"use server";

import { z } from "zod";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";
import {
  checkImages,
  filesFrom,
  imagesExist,
  removeImages,
  uploadImage,
} from "@/lib/supabase/storage";

import type { ImageEntity, ImageRole } from "./image-entity";
import type { Mockup } from "./type";

/**
 * Images of a collection or a product. Both work the same way; only the
 * table, the owner column and the storage folder differ.
 */
const TARGETS = {
  collection: { table: "collection_images", key: "collection_id", folder: "collections" },
  product: { table: "collection_product_images", key: "product_id", folder: "collection-products" },
} as const;

export type EntityImage = {
  id: string;
  image_url: string;
  image_role: ImageRole;
  sort_order: number;
  /** The mockup this image was generated from, if any. */
  mockup_id?: string | null;
};

const entitySchema = z.enum(["collection", "product"]);
const idSchema = z.string().uuid("This item no longer exists. Refresh the page.");

const imageUpdateSchema = z.object({
  image_role: z.enum(["thumbnail", "gallery", "zoom"]),
  sort_order: z.coerce.number().int("Sort order must be a whole number").min(1, "Sort order must be 1 or more"),
});

/** The mockup_id column comes from 05_mockups.sql, which may not be run yet. */
const missingMockupColumn = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  String((error as { message?: string }).message).includes("mockup_id");

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * The images of a collection or product, in display order. With
 * `withMockups`, also the active mockups for "Create with Mockup", so the
 * images manager loads everything in one call.
 */
export async function getEntityImages(
  entity: ImageEntity,
  entityId: string,
  withMockups = false
) {
  return action("getEntityImages", async () => {
    await requireAdmin();

    const target = TARGETS[entitySchema.parse(entity)];

    const imagesQuery = supabaseAdmin
      .from(target.table)
      .select("*")
      .eq(target.key, idSchema.parse(entityId))
      .order("sort_order", { ascending: true });

    const mockupsQuery = withMockups
      ? supabaseAdmin.from("mockups").select("*").order("sort_order", { ascending: true })
      : null;

    const [images, mockupRows] = await Promise.all([
      imagesQuery.then(must),
      mockupsQuery?.then(must) ?? null,
    ]);

    let mockups: Mockup[] | undefined;

    if (mockupRows) {
      const exists = await imagesExist(mockupRows.map((m: Mockup) => m.image_url));
      mockups = mockupRows.map((m: Mockup) => ({ ...m, image_exists: exists[m.image_url] }));
    }

    return { images: images as EntityImage[], mockups };
  });
}

/**
 * Uploads images and saves them in one call. Per file (same order):
 * - `mockup_id`: the mockup the image was generated from ("" if none);
 * - `replace_id`: an existing image this one replaces ("" if none). The new
 *   image takes over its role and position, and the old one is deleted.
 *
 * New images go after the existing ones; the first becomes the thumbnail
 * if there is none yet. If saving fails, the uploaded files are removed.
 */
export async function uploadEntityImages(
  entity: ImageEntity,
  entityId: string,
  formData: FormData
) {
  return action("uploadEntityImages", async () => {
    await requireAdmin();

    const target = TARGETS[entitySchema.parse(entity)];
    const ownerId = idSchema.parse(entityId);

    const files = filesFrom(formData);
    const mockupIds = formData.getAll("mockup_id").map(String);
    const replaceIds = formData.getAll("replace_id").map(String);

    if (files.length === 0) userError("Please choose at least one image.");

    checkImages(files);

    const existing = must(
      await supabaseAdmin
        .from(target.table)
        .select("id, image_url, image_role, sort_order")
        .eq(target.key, ownerId)
    ) as EntityImage[];

    const byId = new Map(existing.map((image) => [image.id, image]));

    let nextSort = Math.max(0, ...existing.map((image) => image.sort_order ?? 0));
    let hasThumbnail = existing.some((image) => image.image_role === "thumbnail");

    const uploadedUrls: string[] = [];

    try {
      const rows: Record<string, string | number>[] = [];

      // A replacement takes the old image's position, but sort order is
      // unique, so it is saved at the end first and moved there once the
      // old image is gone. Keyed by the new image's URL.
      const movesTo = new Map<string, number>();

      for (const [index, file] of files.entries()) {
        const url = await uploadImage(file, target.folder);
        uploadedUrls.push(url);

        const replaced = byId.get(replaceIds[index]);

        let role: ImageRole = "gallery";
        let sortOrder: number;

        if (replaced) {
          role = replaced.image_role;
          sortOrder = ++nextSort;
          movesTo.set(url, replaced.sort_order);
        } else {
          sortOrder = ++nextSort;

          if (!hasThumbnail) {
            role = "thumbnail";
            hasThumbnail = true;
          }
        }

        rows.push({
          [target.key]: ownerId,
          image_url: url,
          image_role: role,
          sort_order: sortOrder,
          ...(mockupIds[index] && { mockup_id: mockupIds[index] }),
        });
      }

      const insert = (values: typeof rows) =>
        supabaseAdmin.from(target.table).insert(values).select();

      let result = await insert(rows);

      // Database without the mockup_id column yet: save without the link.
      if (missingMockupColumn(result.error)) {
        result = await insert(
          rows.map((row) => {
            const copy = { ...row };
            delete copy.mockup_id;
            return copy;
          })
        );
      }

      const saved = must(result) as EntityImage[];

      // Only now that the new rows exist, remove what they replace.
      const replaced = replaceIds
        .map((id) => byId.get(id))
        .filter((image): image is EntityImage => !!image);

      if (replaced.length > 0) {
        must(
          await supabaseAdmin
            .from(target.table)
            .delete()
            .in("id", replaced.map((image) => image.id))
        );

        await removeImages(replaced.map((image) => image.image_url));

        for (const [url, sortOrder] of movesTo) {
          const image = saved.find((row) => row.image_url === url);
          if (!image) continue;

          must(
            await supabaseAdmin
              .from(target.table)
              .update({ sort_order: sortOrder })
              .eq("id", image.id)
          );

          image.sort_order = sortOrder;
        }
      }

      return { images: saved, added: saved.length - replaced.length, replaced: replaced.length };
    } catch (error) {
      // Don't leave files behind that no row points to.
      await removeImages(uploadedUrls);
      throw error;
    }
  }, ({ added, replaced }) =>
    [
      added > 0 && `${plural(added, "image")} added`,
      replaced > 0 && `${plural(replaced, "image")} replaced`,
    ]
      .filter(Boolean)
      .join(", ")
  );
}

/** Changes an image's role and position. */
export async function updateEntityImage(
  entity: ImageEntity,
  imageId: string,
  values: z.input<typeof imageUpdateSchema>
) {
  return action(
    "updateEntityImage",
    async () => {
      await requireAdmin();

      const target = TARGETS[entitySchema.parse(entity)];

      return must(
        await supabaseAdmin
          .from(target.table)
          .update(imageUpdateSchema.parse(values))
          .eq("id", idSchema.parse(imageId))
          .select()
          .single()
      ) as EntityImage;
    },
    "Image updated"
  );
}

/** Deletes an image and its file. */
export async function deleteEntityImage(entity: ImageEntity, imageId: string) {
  return action(
    "deleteEntityImage",
    async () => {
      await requireAdmin();

      const target = TARGETS[entitySchema.parse(entity)];

      const image = must(
        await supabaseAdmin
          .from(target.table)
          .delete()
          .eq("id", idSchema.parse(imageId))
          .select("image_url")
          .single()
      ) as { image_url: string };

      await removeImages([image.image_url]);
    },
    "Image deleted"
  );
}

/**
 * Records which mockup existing images were generated from (found by
 * matching their pixels), all in one call. Without the mockup_id column it
 * quietly does nothing: the match still works for the current session.
 */
export async function linkImagesToMockups(
  entity: ImageEntity,
  links: { imageId: string; mockupId: string }[]
) {
  return action("linkImagesToMockups", async () => {
    await requireAdmin();

    const target = TARGETS[entitySchema.parse(entity)];

    for (const { imageId, mockupId } of links) {
      const { error } = await supabaseAdmin
        .from(target.table)
        .update({ mockup_id: idSchema.parse(mockupId) })
        .eq("id", idSchema.parse(imageId));

      if (missingMockupColumn(error)) return 0;
      if (error) throw error;
    }

    return links.length;
  });
}

