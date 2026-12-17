import type { NextRequest } from "next/server";

/**
 * The public origin the visitor used (e.g. https://ikhlasedu.com).
 * Behind nginx, `request.nextUrl.origin` is the internal address (http://localhost:3003),
 * so redirects built from it send people to localhost. nginx forwards Host and
 * X-Forwarded-Proto, and only routes our own domains here, so these headers are safe to use.
 */
export function publicOrigin(request: NextRequest): string {
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return request.nextUrl.origin;
  const proto =
    request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
    (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  return `${proto}://${host}`;
}
