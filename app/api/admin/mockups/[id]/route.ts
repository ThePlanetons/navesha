import { NextRequest, NextResponse } from "next/server";

import { supabaseAdmin } from "@/lib/supabase/admin";

type Params = Promise<{
  id: string;
}>;

// =========================
// DELETE MOCKUP
// =========================

export async function DELETE(_request: NextRequest, context: { params: Params; }) {
  try {
    const { id } = await context.params;

    // -------------------------
    // Get image
    // -------------------------

    const { data: mockup, error: fetchError, } = await supabaseAdmin
      .from("mockups")
      .select("image_url")
      .eq("id", id)
      .single();

    if (fetchError || !mockup) {
      throw new Error("Mockup not found");
    }

    // -------------------------
    // Extract storage path
    // -------------------------

    const path = mockup.image_url.split("/storage/v1/object/public/uploads/")[1];

    // -------------------------
    // Delete image
    // -------------------------

    if (path) {
      await supabaseAdmin.storage
        .from("uploads")
        .remove([path]);
    }

    // -------------------------
    // Delete DB row
    // -------------------------

    const { error: deleteError, } = await supabaseAdmin
      .from("mockups")
      .delete()
      .eq("id", id);

    if (deleteError) {
      throw new Error(deleteError.message);
    }

    return NextResponse.json({
      success: true,
      message: "Mockup deleted successfully",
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