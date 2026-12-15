/**
 * The site's public base URL, without a trailing slash.
 *
 * In the browser this is the address the user is actually on, so links
 * always come back to the same site. On the server it comes from
 * NEXT_PUBLIC_APP_URL, which must be set to the production domain in the
 * hosting provider's env settings *before building* (NEXT_PUBLIC_ values
 * are baked into the build).
 */
export function getAppUrl() {
  if (typeof window !== "undefined") return window.location.origin;

  const url =
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "http://localhost:3000");

  return url.replace(/\/+$/, "");
}

/**
 * Only allows same-site paths such as "/checkout", so a crafted link like
 * ?next=https://evil.example cannot send users to another site.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/") {
  if (
    !next ||
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\")
  ) {
    return fallback;
  }

  return next;
}
