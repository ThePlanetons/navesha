"use server";

import { z } from "zod";

import { action, must, userError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";
import { nextSortOrder } from "@/lib/supabase/sort-order";
import { filesFrom, imagesExist, removeImages, uploadImage } from "@/lib/supabase/storage";

import type { HeroSlide } from "./page";

const FOLDER = "hero-slides";

const idSchema = z.string().uuid("This slide no longer exists. Refresh the page.");

const fieldsSchema = z.object({
  sort_order: z.coerce
    .number({ message: "Sort order must be a number" })
    .int("Sort order must be a whole number")
    .min(1, "Sort order must be 1 or more")
    // Sent on edit only; new slides go to the end of the list.
    .optional(),
  is_active: z.enum(["true", "false"]).transform((value) => value === "true"),
});

const fieldsFrom = (formData: FormData) =>
  fieldsSchema.parse({
    sort_order: formData.get("sort_order") ?? undefined,
    is_active: formData.get("is_active"),
  });

async function withExists(slide: Omit<HeroSlide, "image_exists">) {
  const exists = await imagesExist([slide.image_url]);
  return { ...slide, image_exists: exists[slide.image_url] } as HeroSlide;
}

/** All slides in display order, with whether each image file still exists. */
export async function getHeroSlides() {
  return action("getHeroSlides", async () => {
    await requireAdmin();

    const slides = must(
      await supabaseAdmin.from("hero_slides").select("*").order("sort_order", { ascending: true })
    ) as HeroSlide[];

    const exists = await imagesExist(slides.map((slide) => slide.image_url));

    return slides.map((slide) => ({ ...slide, image_exists: exists[slide.image_url] }));
  });
}

/** Uploads the image and creates the slide in one call. */
export async function createHeroSlide(formData: FormData) {
  return action(
    "createHeroSlide",
    async () => {
      await requireAdmin();

      const [file] = filesFrom(formData);

      if (!file) userError("Please choose an image for the slide.");

      const fields = fieldsFrom(formData);
      const url = await uploadImage(file, FOLDER);

      try {
        const slide = must(
          await supabaseAdmin
            .from("hero_slides")
            .insert({
              ...fields,
              sort_order: await nextSortOrder("hero_slides"),
              image_url: url,
            })
            .select()
            .single()
        );

        return { ...slide, image_exists: true } as HeroSlide;
      } catch (error) {
        await removeImages([url]);
        throw error;
      }
    },
    "Slide created"
  );
}

/**
 * Updates a slide in one call. A new image (optional) replaces the old
 * one, which is then deleted.
 */
export async function updateHeroSlide(id: string, formData: FormData) {
  return action(
    "updateHeroSlide",
    async () => {
      await requireAdmin();

      const slideId = idSchema.parse(id);

      const current = must(
        await supabaseAdmin.from("hero_slides").select("image_url").eq("id", slideId).single()
      ) as { image_url: string };

      const [file] = filesFrom(formData);
      const fields = fieldsFrom(formData);

      const newUrl = file ? await uploadImage(file, FOLDER) : null;

      try {
        const slide = must(
          await supabaseAdmin
            .from("hero_slides")
            .update({ ...fields, ...(newUrl && { image_url: newUrl }) })
            .eq("id", slideId)
            .select()
            .single()
        );

        if (newUrl) {
          await removeImages([current.image_url]);
          return { ...slide, image_exists: true } as HeroSlide;
        }

        return withExists(slide);
      } catch (error) {
        if (newUrl) await removeImages([newUrl]);
        throw error;
      }
    },
    "Slide updated"
  );
}

/** Deletes a slide and its image. */
export async function deleteHeroSlide(id: string) {
  return action(
    "deleteHeroSlide",
    async () => {
      await requireAdmin();

      const slide = must(
        await supabaseAdmin
          .from("hero_slides")
          .delete()
          .eq("id", idSchema.parse(id))
          .select("image_url")
          .single()
      ) as { image_url: string };

      await removeImages([slide.image_url]);
    },
    "Slide deleted"
  );
}
