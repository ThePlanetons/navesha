import { UserError } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";

/**
 * Throws unless the signed-in user is an admin. Call it first in every
 * admin server action: they use the service-role client, which bypasses
 * database security rules.
 */
export async function requireAdmin() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) throw new UserError("Your session has expired. Please sign in again.");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    throw new UserError("Only admins can do this.");
  }
}
