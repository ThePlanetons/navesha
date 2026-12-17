import { UserError } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { imageFileError } from "@/lib/upload-limits";

/**
 * Image files in the public "uploads" bucket, for server actions only
 * (uses the service-role client).
 */

const BUCKET = "uploads";
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`;

/** The storage path inside the bucket, from a public URL. */
export const storagePath = (url: string) => url.split(PUBLIC_PREFIX)[1] ?? null;

/** The non-empty files sent under `name`. */
export function filesFrom(formData: FormData, name = "file") {
  return formData
    .getAll(name)
    .filter((item): item is File => item instanceof File && item.size > 0);
}

/** Throws a user-readable error unless every file is an acceptable image. */
export function checkImages(files: File[]) {
  for (const file of files) {
    const problem = imageFileError(file);
    if (problem) throw new UserError(problem);
  }
}

/** Uploads one image under `folder` and returns its public URL. */
export async function uploadImage(file: File, folder: string) {
  checkImages([file]);

  const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
  const path = `${folder}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(path, file, { cacheControl: "3600", upsert: false });

  if (error) {
    console.error("[storage] upload failed", error);
    throw new UserError(`Couldn't upload "${file.name}". Please try again.`);
  }

  return supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/**
 * Deletes files by public URL. Best effort: a file that is already gone
 * (or fails to delete) must not fail the action that removed its row.
 */
export async function removeImages(urls: (string | null | undefined)[]) {
  const paths = urls.map((url) => (url ? storagePath(url) : null)).filter(Boolean) as string[];

  if (paths.length === 0) return;

  const { error } = await supabaseAdmin.storage.from(BUCKET).remove(paths);

  if (error) console.error("[storage] remove failed", paths, error);
}

/** Whether the file behind each URL still exists, keyed by URL. */
export async function imagesExist(urls: string[]) {
  const entries = await Promise.all(
    urls.map(async (url) => {
      const path = storagePath(url);

      if (!path) return [url, false] as const;

      const folder = path.split("/").slice(0, -1).join("/");
      const name = path.split("/").pop();

      const { data } = await supabaseAdmin.storage
        .from(BUCKET)
        .list(folder, { search: name });

      return [url, !!data?.some((file) => file.name === name)] as const;
    })
  );

  return Object.fromEntries(entries) as Record<string, boolean>;
}
