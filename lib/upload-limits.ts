/**
 * The one place the app's file-upload limit is set. Safe to import on the
 * client and the server (no server-only dependencies).
 *
 * The host (Vercel) rejects any request over 4.5 MB, so a single image can
 * be at most 4 MB; bigger selections are sent in several calls.
 */

export const MAX_UPLOAD_MB = 4;

export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

/** Value for `<input type="file" accept>`. */
export const IMAGE_ACCEPT = "image/*";

/** Short helper text for upload fields. */
export const IMAGE_UPLOAD_HINT = `PNG, JPG or WebP, up to ${MAX_UPLOAD_MB} MB`;

export const tooLargeMessage = (fileName?: string) =>
  fileName
    ? `"${fileName}" is larger than ${MAX_UPLOAD_MB} MB. Please choose a smaller image.`
    : `That image is larger than ${MAX_UPLOAD_MB} MB. Please choose a smaller one.`;

/** A user-readable reason the file can't be uploaded, or null when it's fine. */
export function imageFileError(file: File, named = true): string | null {
  if (!file.type.startsWith("image/")) {
    return named
      ? `"${file.name}" is not an image. Please choose image files only.`
      : "Please choose an image file.";
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    return tooLargeMessage(named ? file.name : undefined);
  }

  return null;
}
