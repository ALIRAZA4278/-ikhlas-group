"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { isStaffEmail } from "@/lib/account-guards";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient, siteUrl } from "@/lib/supabase/server";
import { howHeardOptions } from "@/lib/site";

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || undefined);

const SignupSchema = z.object({
  name: z.string().trim().min(3).max(120),
  mobile: z.string().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^03\d{9}$/)),
  email: z.string().trim().toLowerCase().email().max(200),
  program: z.enum(["DPT", "BSN"]),
  city: z.string().trim().min(2).max(80),
  cnic: z.string().regex(/^\d{13}$/),
  how_heard: z.enum(howHeardOptions as [string, ...string[]]).or(z.literal("")),
  consent: z.literal("on"),
  utm_source: opt(200),
  utm_medium: opt(200),
  utm_campaign: opt(200),
  utm_content: opt(200),
  fbclid: opt(300),
  gclid: opt(300),
  landing_page: opt(500),
  referrer: opt(500),
  device: opt(20),
});

export type SignupResult =
  | { status: "ok"; email: string; applicantNo: string | null }
  | { status: "exists" }
  | { status: "invalid"; message: string }
  | { status: "error"; message: string };

// Simple per-instance limiter (swap for Upstash/Redis on Vercel if abuse shows up).
const hits = new Map<string, number[]>();
function limited(key: string, max = 3, windowMs = 10 * 60_000) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  recent.push(now);
  hits.set(key, recent);
  return recent.length > max;
}

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function signUpApplicant(formData: FormData): Promise<SignupResult> {
  const parsed = SignupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "invalid", message: "Please check the highlighted fields and try again." };
  const d = parsed.data;

  if (limited(`ip:${await clientIp()}`, 10) || limited(`email:${d.email}`)) {
    return { status: "error", message: "Too many attempts. Please wait a few minutes and try again." };
  }

  const supabase = await createClient();

  const { data: exists, error: existsErr } = await supabase.rpc("applicant_exists", { p_email: d.email, p_mobile: d.mobile });
  if (existsErr) return { status: "error", message: "We couldn't reach the admission system. Please try again." };
  if (exists) return { status: "exists" };

  // Guard: a staff email must never become a student account (it would lock that person out of the admin panel).
  if (await isStaffEmail(d.email)) {
    return { status: "invalid", message: "This email belongs to an IKHLAS staff account. Please apply with a different email address." };
  }

  const { error } = await supabase.auth.signInWithOtp({
    email: d.email,
    options: {
      shouldCreateUser: true,
      emailRedirectTo: `${siteUrl()}/auth/callback?next=/portal/welcome`,
      data: {
        kind: "applicant",
        full_name: d.name,
        mobile: d.mobile,
        city: d.city,
        cnic: d.cnic,
        program: d.program,
        how_heard: d.how_heard || undefined,
        utm_source: d.utm_source,
        utm_medium: d.utm_medium,
        utm_campaign: d.utm_campaign,
        utm_content: d.utm_content,
        fbclid: d.fbclid,
        gclid: d.gclid,
        landing_page: d.landing_page,
        referrer: d.referrer,
        device: d.device,
      },
    },
  });

  if (error) {
    // Unique mobile/email violations surface from the signup trigger as a database error.
    // Log every failure: a 429 or "not authorized" here means a lost lead, and the message
    // tells a project-wide mail limit apart from a per-address cooldown.
    console.error("signup failed", error.status, error.message);
    if (/database error/i.test(error.message)) return { status: "exists" };
    if (/invalid|not authorized/i.test(error.message))
      return { status: "invalid", message: "We couldn't send an email to that address. Please check it and try again." };
    if (error.status === 429) return { status: "error", message: "Too many emails sent. Please wait a minute and try again." };
    return { status: "error", message: "Something went wrong creating your account. Please try again or WhatsApp us." };
  }

  // The saved applicant's number, so the Meta Lead event can carry an eventID tied to this one application.
  const { data: saved } = await createAdminClient().from("applicants").select("applicant_no").eq("email", d.email).maybeSingle<{ applicant_no: string }>();
  return { status: "ok", email: d.email, applicantNo: saved?.applicant_no ?? null };
}

export async function resendLink(email: string): Promise<{ ok: boolean; message?: string }> {
  const e = z.string().email().safeParse(email.trim().toLowerCase());
  if (!e.success) return { ok: false };
  if (limited(`resend:${e.data}`, 2)) return { ok: false, message: "Please wait a few minutes before resending." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: e.data,
    options: { shouldCreateUser: false, emailRedirectTo: `${siteUrl()}/auth/callback?next=/portal/welcome` },
  });
  if (error) return { ok: false, message: error.status === 429 ? "Please wait a minute before resending." : "Couldn't resend right now." };
  return { ok: true };
}
