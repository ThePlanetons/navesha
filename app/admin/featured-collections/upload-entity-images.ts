import type { ActionResult } from "@/lib/actions/result";
import { MAX_UPLOAD_BYTES, tooLargeMessage } from "@/lib/upload-limits";

import { type EntityImage, uploadEntityImages } from "./image-actions";
import type { ImageEntity } from "./image-entity";

/**
 * Each call stays under the global upload limit, so a large selection
 * goes up as a few calls; each one still uploads and saves its images
 * together.
 */
const MAX_BATCH_BYTES = MAX_UPLOAD_BYTES;

export type UploadItem = {
  file: File;
  /** The mockup this image was generated from. */
  mockupId?: string | null;
  /** An existing image this one replaces (takes its role and position). */
  replaceId?: string | null;
};

type Uploaded = { images: EntityImage[]; added: number; replaced: number };

function toBatches(items: UploadItem[]) {
  const batches: UploadItem[][] = [];
  let current: UploadItem[] = [];
  let size = 0;

  for (const item of items) {
    if (current.length > 0 && size + item.file.size > MAX_BATCH_BYTES) {
      batches.push(current);
      current = [];
      size = 0;
    }

    current.push(item);
    size += item.file.size;
  }

  if (current.length > 0) batches.push(current);

  return batches;
}

/**
 * Uploads and saves images for a collection or product. Returns one
 * combined result, so callers can pass it straight to runAction.
 */
export async function uploadImages(
  entity: ImageEntity,
  entityId: string,
  items: UploadItem[]
): Promise<ActionResult<Uploaded>> {
  const tooLarge = items.find((item) => item.file.size > MAX_UPLOAD_BYTES);

  if (tooLarge) {
    return {
      ok: false,
      error: tooLargeMessage(tooLarge.file.name),
    };
  }

  const total: Uploaded = { images: [], added: 0, replaced: 0 };
  let message: string | undefined;

  for (const batch of toBatches(items)) {
    const formData = new FormData();

    for (const { file, mockupId, replaceId } of batch) {
      formData.append("file", file);
      formData.append("mockup_id", mockupId ?? "");
      formData.append("replace_id", replaceId ?? "");
    }

    const result = await uploadEntityImages(entity, entityId, formData);

    if (!result.ok) {
      // Earlier batches are already saved; say so, so nothing is uploaded twice.
      return total.images.length > 0
        ? { ...result, error: `${result.error} (${total.images.length} uploaded before this.)` }
        : result;
    }

    total.images.push(...result.data.images);
    total.added += result.data.added;
    total.replaced += result.data.replaced;
    message = result.message;
  }

  const summary = [
    total.added > 0 && `${total.added} ${total.added === 1 ? "image" : "images"} added`,
    total.replaced > 0 &&
      `${total.replaced} ${total.replaced === 1 ? "image" : "images"} replaced`,
  ]
    .filter(Boolean)
    .join(", ");

  return { ok: true, data: total, message: summary || message };
}
