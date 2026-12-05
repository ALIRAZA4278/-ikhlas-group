"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient, siteUrl } from "@/lib/supabase/server";

export type StaffLoginState = { error?: string; sent?: string } | null;

const hits = new Map<string, number[]>();
function limited(key: string, max: number, windowMs = 10 * 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > max;
}
async function ip() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

const safeNext = (n: unknown) => (typeof n === "string" && n.startsWith("/admin") && !n.startsWith("//") ? n : "/admin");

const PasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(200),
  password: z.string().min(1).max(200),
});

export async function staffPasswordLogin(_prev: StaffLoginState, formData: FormData): Promise<StaffLoginState> {
  const parsed = PasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter your work email and password." };
  const { email, password } = parsed.data;
  if (limited(`ip:${await ip()}`, 20) || limited(`email:${email}`, 8)) {
    return { error: "Too many attempts. Wait a few minutes and try again." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Email or password is incorrect." };

  const { data: role } = await supabase.rpc("link_staff_account");
  if (!role) {
    await supabase.auth.signOut();
    return { error: "This account doesn't have staff access. Ask your super admin to add you." };
  }
  redirect(safeNext(formData.get("next")));
}

export async function staffMagicLink(_prev: StaffLoginState, formData: FormData): Promise<StaffLoginState> {
  const email = z.string().trim().toLowerCase().email().max(200).safeParse(formData.get("email"));
  if (!email.success) return { error: "Enter your work email." };
  if (limited(`ip:${await ip()}`, 10) || limited(`link:${email.data}`, 3)) {
    return { error: "Too many attempts. Wait a few minutes and try again." };
  }

  const supabase = await createClient();
  await supabase.auth.signInWithOtp({
    email: email.data,
    options: {
      shouldCreateUser: true,
      data: { kind: "staff" },
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/admin/account?welcome=1`,
    },
  });
  // Same answer whether or not the email belongs to staff, so the form can't be used to discover staff emails.
  return { sent: "If this email belongs to an IKHLAS staff account, a sign-in link is on its way. Check your inbox." };
}
