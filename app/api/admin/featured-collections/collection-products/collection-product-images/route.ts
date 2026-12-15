// app/api/admin/featured-collections/collection-products/collection-product-images/route.ts

import { NextRequest, NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  try {
    const productId = request.nextUrl.searchParams.get("product_id");

    if (!productId) {
      throw new Error(
        "Product id is required"
      );
    }

    const { data, error } = await supabaseAdmin
      .from("collection_product_images")
      .select("*")
      .eq("product_id", productId)
      .order("sort_order", { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json(data);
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

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const {
      product_id,
      image_url,
      image_role,
      sort_order,
      mockup_id,
    } = body;

    if (!product_id) {
      throw new Error("Product id is required");
    }

    if (!image_url) {
      throw new Error("Image URL is required");
    }

    let nextSortOrder = sort_order;

    if (nextSortOrder == null) {
      const { data: lastImage, error: lastImageError } = await supabaseAdmin
        .from("collection_product_images")
        .select("sort_order")
        .eq("product_id", product_id)
        .order("sort_order", { ascending: false, })
        .limit(1)
        .maybeSingle();

      if (lastImageError) {
        throw new Error(lastImageError.message);
      }

      nextSortOrder = lastImage ? lastImage.sort_order + 1 : 1;
    }

    const nextImageRole = image_role ?? (nextSortOrder === 1 ? "thumbnail" : "gallery");

    const row = {
      product_id,
      image_url,
      image_role: nextImageRole,
      sort_order: nextSortOrder,
    };

    const insertImage = (values: typeof row & { mockup_id?: string }) =>
      supabaseAdmin
        .from("collection_product_images")
        .insert(values)
        .select()
        .single();

    let { data, error } = await insertImage(
      mockup_id ? { ...row, mockup_id } : row
    );

    // Database without the mockup_id column yet (05_mockups.sql not run):
    // save the image without the link instead of failing.
    if (error?.message.includes("mockup_id")) {
      ({ data, error } = await insertImage(row));
    }

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      message: "Image created successfully",
      data,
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