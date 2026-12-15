// app/api/admin/collection-images/route.ts

import { NextRequest, NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

export async function GET(request: NextRequest) {
  const collectionId = request.nextUrl.searchParams.get("collection_id");

  if (!collectionId) {
    return NextResponse.json(
      { error: "collection_id is required" },
      { status: 400 }
    );
  }

  const { data, error } = await supabaseAdmin
    .from("collection_images")
    .select("*")
    .eq("collection_id", collectionId)
    .order("sort_order", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(data);
}

export async function POST(request: Request) {
  const body = await request.json();

  const {
    collection_id,
    image_url,
    image_role,
  } = body;

  if (!collection_id) {
    return NextResponse.json(
      { error: "Collection id is required" },
      { status: 400 }
    );
  }

  if (!image_url) {
    return NextResponse.json(
      { error: "Image URL is required" },
      { status: 400 }
    );
  }

  // Get the latest sort_order for this collection
  const { data: latestImage, error: latestError } =
    await supabaseAdmin
      .from("collection_images")
      .select("sort_order")
      .eq("collection_id", collection_id)
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();

  if (latestError) {
    return NextResponse.json(
      { error: latestError.message },
      { status: 500 }
    );
  }

  const sortOrder = latestImage
    ? latestImage.sort_order + 1
    : 1;

  // First image = thumbnail
  const role = latestImage
    ? image_role ?? "gallery"
    : "thumbnail";

  const { data, error } = await supabaseAdmin
    .from("collection_images")
    .insert({
      collection_id,
      image_url,
      image_role: role,
      sort_order: sortOrder,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(data);
}

export async function PUT(request: Request) {
  const body = await request.json();

  const { id, ...updateData } = body;

  const { data, error } = await supabaseAdmin
    .from("collection_images")
    .update(updateData)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json(data);
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);

  const id = searchParams.get("id");

  if (!id) {
    return NextResponse.json(
      { error: "Image ID is required" },
      { status: 400 }
    );
  }

  const { error } = await supabaseAdmin
    .from("collection_images")
    .delete()
    .eq("id", id);

  if (error) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }

  return NextResponse.json({
    success: true,
  });
}