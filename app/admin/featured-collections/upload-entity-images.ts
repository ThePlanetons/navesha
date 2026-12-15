export type ImageTarget = {
  entityId: string;
  entityKey: "collection_id" | "product_id";
  uploadUrl: string;
  createUrl: string;
};

/**
 * Uploads images for a collection or a product and returns the created
 * image ids, in the same order as the files.
 * - Collections: the upload route stores the files and creates the image
 *   rows itself, so everything goes in one request.
 * - Products: the upload route only stores a file and returns its URL;
 *   each image row is then created separately (it picks the next sort
 *   order, and makes the first image the thumbnail).
 *
 * mockupIds (optional, one per file) records which mockup each image was
 * generated from.
 */
export async function uploadEntityImages(
  files: File[],
  { entityId, entityKey, uploadUrl, createUrl }: ImageTarget,
  mockupIds: (string | null)[] = []
): Promise<string[]> {
  if (entityKey === "collection_id") {
    const formData = new FormData();

    files.forEach((file, index) => {
      formData.append("file", file);
      formData.append("mockup_id", mockupIds[index] ?? "");
    });

    formData.append("collection_id", entityId);

    const response = await fetch(uploadUrl, { method: "POST", body: formData });
    const result = await response.json();

    if (!response.ok) throw new Error(result.error || "Upload failed");

    return (result.images ?? []).map((image: { id: string }) => image.id);
  }

  const ids: string[] = [];

  for (const [index, file] of files.entries()) {
    const formData = new FormData();

    formData.append("file", file);

    const uploadResponse = await fetch(uploadUrl, {
      method: "POST",
      body: formData,
    });

    const uploadResult = await uploadResponse.json();

    if (!uploadResponse.ok) {
      throw new Error(uploadResult.error || "Upload failed");
    }

    const imageResponse = await fetch(createUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        [entityKey]: entityId,
        image_url: uploadResult.url,
        ...(mockupIds[index] && { mockup_id: mockupIds[index] }),
      }),
    });

    const imageResult = await imageResponse.json();

    if (!imageResponse.ok) {
      throw new Error(imageResult.error || "Could not save image");
    }

    ids.push(imageResult.data?.id);
  }

  return ids;
}
