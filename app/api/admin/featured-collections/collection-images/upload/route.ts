// app/api/admin/featured-collections/collection-images/upload/route.ts

import { NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();

    const collectionId = formData.get("collection_id");

    if (!collectionId || typeof collectionId !== "string") {
      throw new Error("Collection ID is required");
    }

    const files = formData
      .getAll("file")
      .filter((item): item is File => item instanceof File);

    if (files.length === 0) {
      throw new Error("At least one file is required");
    }

    // -------------------------
    // Validate all files first
    // -------------------------

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        throw new Error(`Only image files are allowed: ${file.name}`);
      }
    }

    // -------------------------
    // Continue after existing images
    // -------------------------

    const { data: existingImages, error: existingError } = await supabaseAdmin
      .from("collection_images")
      .select("sort_order, image_role")
      .eq("collection_id", collectionId);

    if (existingError) {
      throw new Error(existingError.message);
    }

    const lastSortOrder = Math.max(
      0,
      ...(existingImages ?? []).map((image) => image.sort_order ?? 0)
    );

    const hasThumbnail = (existingImages ?? []).some(
      (image) => image.image_role === "thumbnail"
    );

    // -------------------------
    // Upload files to Storage
    // -------------------------

    // Optional, one per file in the same order: the mockup each image was
    // generated from ("" for plain uploads).
    const mockupIds = formData.getAll("mockup_id").map(String);

    const uploadedImages: {
      collection_id: string;
      image_url: string;
      image_role: string;
      sort_order: number;
      mockup_id?: string;
    }[] = [];

    for (const [index, file] of files.entries()) {
      const extension = file.name.split(".").pop();

      const fileName = `collections/${Date.now()}-${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabaseAdmin.storage
        .from("uploads")
        .upload(fileName, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        throw new Error(uploadError.message);
      }

      const { data: publicUrlData } = supabaseAdmin.storage
        .from("uploads")
        .getPublicUrl(fileName);

      uploadedImages.push({
        collection_id: collectionId,
        image_url: publicUrlData.publicUrl,
        // Only the first image of a collection becomes its thumbnail.
        image_role: !hasThumbnail && index === 0 ? "thumbnail" : "gallery",
        sort_order: lastSortOrder + index + 1,
        ...(mockupIds[index] && { mockup_id: mockupIds[index] }),
      });
    }

    // -------------------------
    // Save all images to DB
    // -------------------------

    const insertImages = (rows: typeof uploadedImages) =>
      supabaseAdmin.from("collection_images").insert(rows).select();

    let { data: savedImages, error: databaseError } =
      await insertImages(uploadedImages);

    // Database without the mockup_id column yet (05_mockups.sql not run):
    // save the images without the link instead of failing.
    if (databaseError?.message.includes("mockup_id")) {
      ({ data: savedImages, error: databaseError } = await insertImages(
        uploadedImages.map((image) => {
          const row = { ...image };
          delete row.mockup_id;
          return row;
        })
      ));
    }

    if (databaseError) {
      // Don't leave the uploaded files behind without rows.
      await supabaseAdmin.storage
        .from("uploads")
        .remove(
          uploadedImages.map(
            (image) => image.image_url.split("/storage/v1/object/public/uploads/")[1]
          )
        );

      throw new Error(databaseError.message);
    }

    // -------------------------
    // Response
    // -------------------------

    return NextResponse.json({
      success: true,
      images: savedImages,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : String(error),
      },
      {
        status: 500,
      }
    );
  }
}
