import { must } from "@/lib/actions/result";
import { supabaseAdmin } from "@/lib/supabase/admin";

/**
 * The sort order for a new row: one after the last row in `table`
 * (optionally only among rows matching `scope`, e.g. one category).
 * New items are always added to the end; admins reorder them by editing.
 */
export async function nextSortOrder(table: string, scope: Record<string, string> = {}) {
  let query = supabaseAdmin
    .from(table)
    .select("sort_order")
    .order("sort_order", { ascending: false })
    .limit(1);

  for (const [column, value] of Object.entries(scope)) {
    query = query.eq(column, value);
  }

  const last = must(await query.maybeSingle()) as { sort_order: number | null } | null;

  return (last?.sort_order ?? 0) + 1;
}
