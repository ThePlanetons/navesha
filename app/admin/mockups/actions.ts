"use server";

import { supabaseAdmin } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/supabase/require-admin";

import type { PosterArea } from "../featured-collections/type";
import { nameFromFile } from "./mockup-name";
import type { Mockup } from "./page";

type Result = { ok: true; mockup: Mockup } | { ok: false; error: string };

const BUCKET = "uploads";
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;
const MAX_FILE_SIZE = 10 * 1024 * 1024;

async function uploadImage(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("Only image files are allowed");
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Image must be 10 MB or smaller");
  }

  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `mockups/${Date.now()}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, file, { cacheControl: "3600", upsert: false });

  if (error) throw new Error(error.message);

  const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(path);

  return { path, url: data.publicUrl };
}

async function removeImage(url: string) {
  const path = url.split(PUBLIC_PREFIX)[1];

  if (path) await supabaseAdmin.storage.from(BUCKET).remove([path]);
}

const getFile = (formData: FormData) => {
  const file = formData.get("file");

  return file instanceof File && file.size > 0 ? file : null;
};

/** undefined = not sent (leave as is), null = clear. */
function getPosterArea(formData: FormData): PosterArea | null | undefined {
  const raw = formData.get("poster_area");

  if (typeof raw !== "string") return undefined;
  if (raw === "") return null;

  const area = JSON.parse(raw) as PosterArea;
  const values = [area.x, area.y, area.width, area.height];

  if (values.some((v) => typeof v !== "number" || v < 0 || v > 1)) {
    throw new Error("Invalid poster area");
  }

  return area;
}

const fail = (error: unknown): Result => ({
  ok: false,
  error: error instanceof Error ? error.message : "Something went wrong",
});

/**
 * Uploads the image and creates the mockup in one call. Sort order goes
 * to the end of the list, the mockup starts active, and the name comes
 * from the file name when left empty.
 */
export async function createMockup(formData: FormData): Promise<Result> {
  let uploadedUrl: string | null = null;

  try {
    await requireAdmin();

    const file = getFile(formData);

    if (!file) throw new Error("Please choose a mockup image");

    const posterArea = getPosterArea(formData);

    const { data: last } = await supabaseAdmin
      .from("mockups")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

    const sortOrder = (last?.sort_order ?? 0) + 1;

    const name =
      String(formData.get("name") ?? "").trim() ||
      nameFromFile(file.name) ||
      `Mockup ${sortOrder}`;

    const { url } = await uploadImage(file);

    uploadedUrl = url;

    const { data, error } = await supabaseAdmin
      .from("mockups")
      .insert({
        name,
        image_url: url,
        sort_order: sortOrder,
        is_active: true,
        ...(posterArea !== undefined && { poster_area: posterArea }),
      })
      .select()
      .single();

    if (error) throw new Error(error.message);

    return { ok: true, mockup: { ...data, image_exists: true } };
  } catch (error) {
    // Don't leave an orphaned file behind if the row was not created.
    if (uploadedUrl) await removeImage(uploadedUrl).catch(() => {});

    return fail(error);
  }
}

/** Updates a mockup; a new image replaces (and deletes) the old one. */
export async function updateMockup(
  id: string,
  formData: FormData
): Promise<Result> {
  let uploadedUrl: string | null = null;

  try {
    await requireAdmin();

    const { data: current, error: currentError } = await supabaseAdmin
      .from("mockups")
      .select("image_url")
      .eq("id", id)
      .single();

    if (currentError || !current) throw new Error("Mockup not found");

    const file = getFile(formData);
    const posterArea = getPosterArea(formData);

    const name = String(formData.get("name") ?? "").trim();
    const sortOrder = Number(formData.get("sort_order"));

    if (!Number.isInteger(sortOrder) || sortOrder < 1) {
      throw new Error("Sort order must be 1 or more");
    }

    if (file) uploadedUrl = (await uploadImage(file)).url;

    const { data, error } = await supabaseAdmin
      .from("mockups")
      .update({
        name: name || (file && nameFromFile(file.name)) || "Mockup",
        sort_order: sortOrder,
        is_active: formData.get("is_active") === "true",
        ...(uploadedUrl && { image_url: uploadedUrl }),
        ...(posterArea !== undefined && { poster_area: posterArea }),
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw new Error(error.message);

    if (uploadedUrl) await removeImage(current.image_url).catch(() => {});

    return { ok: true, mockup: { ...data, image_exists: true } };
  } catch (error) {
    if (uploadedUrl) await removeImage(uploadedUrl).catch(() => {});

    return fail(error);
  }
}
