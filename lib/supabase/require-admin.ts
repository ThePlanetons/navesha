import { createClient } from "@/lib/supabase/server";

/**
 * Throws unless the signed-in user is an admin. Call it first in every
 * server action that uses the service-role client.
 */
export async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new Error("Please sign in again");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") throw new Error("Only admins can do this");
}
