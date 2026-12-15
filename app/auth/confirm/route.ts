import { createClient } from "@/lib/supabase/server";
import { safeNextPath } from "@/lib/app-url";
import { type EmailOtpType } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { type NextRequest } from "next/server";

/**
 * Landing page for every Supabase email link (sign-up confirmation and
 * password reset). It turns the link into a session, then sends the user
 * on to ?next=. Handles both link styles:
 * - ?code=...                      (Supabase's default email template)
 * - ?token_hash=...&type=...       (custom template, works across devices)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const code = searchParams.get("code");
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNextPath(searchParams.get("next"));

  const fail = (message: string) =>
    redirect(`/auth/error?error=${encodeURIComponent(message)}`);

  // Supabase sends expired or already-used links here with an error.
  const linkError =
    searchParams.get("error_description") ?? searchParams.get("error");

  if (linkError) fail(linkError);

  const supabase = await createClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) fail(error.message);

    redirect(next);
  }

  if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });

    if (error) fail(error.message);

    redirect(next);
  }

  fail("This link is invalid or incomplete. Please request a new one.");
}
