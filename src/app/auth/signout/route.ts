import { NextResponse, type NextRequest } from "next/server";
import { publicOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const to = request.nextUrl.searchParams.get("to") === "admin" ? "/admin/login" : "/login";
  return NextResponse.redirect(new URL(to, publicOrigin(request)), { status: 303 });
}
