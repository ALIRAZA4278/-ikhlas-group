import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { publicOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

const safePath = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : null);

// `next` is either a path, or the full emailRedirectTo passed in by the template as
// {{ .RedirectTo }} (e.g. https://ikhlasedu.com/auth/callback?next=/admin/account).
// Only our own origin is accepted; a wrapped /auth/callback?next= is unwrapped so
// staff land in /admin and applicants in /portal from the same template.
function resolveNext(raw: string | null, origin: string) {
  const path = safePath(raw);
  if (path) return path;
  if (!raw) return "/portal";
  try {
    const url = new URL(raw);
    if (url.origin !== origin) return "/portal";
    if (url.pathname === "/auth/callback") return safePath(url.searchParams.get("next")) ?? "/portal";
    return safePath(url.pathname + url.search) ?? "/portal";
  } catch {
    return "/portal";
  }
}

// Email links built from {{ .TokenHash }} land here. Unlike /auth/callback (PKCE),
// this works when the student opens the email on a different device or browser.
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const origin = publicOrigin(request);
  const token_hash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = resolveNext(searchParams.get("next"), origin);

  if (token_hash && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  const url = new URL("/login", origin);
  url.searchParams.set("error", "link");
  return NextResponse.redirect(url);
}
