"use server";

import { z } from "zod";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { nextSortOrder } from "@/lib/supabase/sort-order";
import { filesFrom, imagesExist, removeImages, uploadImage } from "@/lib/supabase/storage";

import type { PosterArea } from "../featured-collections/type";
import { nameFromFile } from "./mockup-name";
import type { Mockup } from "./page";

const FOLDER = "mockups";

const idSchema = z.string().uuid("This mockup no longer exists. Refresh the page.");

const posterAreaSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().min(0).max(1),
  height: z.number().min(0).max(1),
});

/** undefined = not sent (leave as is), null = clear. */
function getPosterArea(formData: FormData): PosterArea | null | undefined {
  const raw = formData.get("poster_area");

  if (typeof raw !== "string") return undefined;
  if (raw === "") return null;

  const parsed = posterAreaSchema.safeParse(JSON.parse(raw));

  if (!parsed.success) userError("The poster area is invalid. Please draw it again.");

  return parsed.data;
}

/** All mockups in display order, with whether each image file still exists. */
export async function getMockups() {
  return action("getMockups", async () => {
    await requireAdmin();

    const mockups = must(
      await supabaseAdmin.from("mockups").select("*").order("sort_order", { ascending: true })
    ) as Mockup[];

    const exists = await imagesExist(mockups.map((m) => m.image_url));

    return mockups.map((m) => ({ ...m, image_exists: exists[m.image_url] }));
  });
}

/**
 * Uploads the image and creates the mockup in one call. Sort order goes
 * to the end of the list, it starts active unless switched off, and the name comes
 * from the file name when left empty.
 */
export async function createMockup(formData: FormData) {
  return action(
    "createMockup",
    async () => {
      await requireAdmin();

      const [file] = filesFrom(formData);

      if (!file) userError("Please choose a mockup image.");

      const posterArea = getPosterArea(formData);

      const sortOrder = await nextSortOrder("mockups");

      const name =
        String(formData.get("name") ?? "").trim() ||
        nameFromFile(file.name) ||
        `Mockup ${sortOrder}`;

      const url = await uploadImage(file, FOLDER);

      try {
        const mockup = must(
          await supabaseAdmin
            .from("mockups")
            .insert({
              name,
              image_url: url,
              sort_order: sortOrder,
              is_active: formData.get("is_active") !== "false",
              ...(posterArea !== undefined && { poster_area: posterArea }),
            })
            .select()
            .single()
        ) as Mockup;

        return { ...mockup, image_exists: true };
      } catch (error) {
        // Don't leave the file behind if the row was not created.
        await removeImages([url]);
        throw error;
      }
    },
    "Mockup created"
  );
}

/** Updates a mockup; a new image replaces (and deletes) the old one. */
export async function updateMockup(id: string, formData: FormData) {
  return action(
    "updateMockup",
    async () => {
      await requireAdmin();

      const current = must(
        await supabaseAdmin
          .from("mockups")
          .select("image_url")
          .eq("id", idSchema.parse(id))
          .single()
      ) as { image_url: string };

      const [file] = filesFrom(formData);
      const posterArea = getPosterArea(formData);

      const name = String(formData.get("name") ?? "").trim();
      const sortOrder = Number(formData.get("sort_order"));

      if (!Number.isInteger(sortOrder) || sortOrder < 1) {
        userError("Sort order must be a whole number, 1 or more.");
      }

      const newUrl = file ? await uploadImage(file, FOLDER) : null;

      try {
        const mockup = must(
          await supabaseAdmin
            .from("mockups")
            .update({
              name: name || (file && nameFromFile(file.name)) || "Mockup",
              sort_order: sortOrder,
              is_active: formData.get("is_active") === "true",
              ...(newUrl && { image_url: newUrl }),
              ...(posterArea !== undefined && { poster_area: posterArea }),
            })
            .eq("id", id)
            .select()
            .single()
        ) as Mockup;

        if (newUrl) await removeImages([current.image_url]);

        return { ...mockup, image_exists: true };
      } catch (error) {
        if (newUrl) await removeImages([newUrl]);
        throw error;
      }
    },
    "Mockup updated"
  );
}

/** Deletes a mockup and its image. Images made from it keep working. */
export async function deleteMockup(id: string) {
  return action(
    "deleteMockup",
    async () => {
      await requireAdmin();

      const mockup = must(
        await supabaseAdmin
          .from("mockups")
          .delete()
          .eq("id", idSchema.parse(id))
          .select("image_url")
          .single()
      ) as { image_url: string };

      await removeImages([mockup.image_url]);
    },
    "Mockup deleted"
  );
}
