"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { MailCheck, RotateCw } from "lucide-react";
import { resendLink } from "../actions";
import { site } from "@/lib/site";

/** Session key the apply form uses to hand the email to this page (kept out of the URL on purpose). */
export const SIGNUP_EMAIL_KEY = "ikhlas_signup_email";

export function SignupSuccess() {
  const [email, setEmail] = useState<string | null>(null);
  const [resendMsg, setResendMsg] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from browser storage after mount
      setEmail(sessionStorage.getItem(SIGNUP_EMAIL_KEY));
    } catch {
      /* storage blocked */
    }
  }, []);

  return (
    <div className="py-6 text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 text-teal-700">
        <MailCheck className="h-8 w-8" aria-hidden />
      </span>
      <p className="mt-6 text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">Registration complete</p>
      <h1 className="mt-2 text-2xl font-bold text-navy-900 sm:text-3xl">Thank you! Now check your inbox</h1>
      <p className="mx-auto mt-3 max-w-sm text-muted">
        We&apos;ve sent a link to {email ? <strong className="text-navy-900">{email}</strong> : "your email"}. Open it to set your
        password and start your admission form. Don&apos;t see it? Check your spam folder.
      </p>
      <p className="mx-auto mt-3 max-w-sm text-xs text-muted">Open the link on this same device and browser.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {email && (
          <button
            className="inline-flex items-center gap-2 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-50 disabled:opacity-60"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const r = await resendLink(email);
                setResendMsg(r.ok ? "Sent again — check your inbox." : (r.message ?? "Couldn't resend right now."));
              })
            }
          >
            <RotateCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} aria-hidden /> Resend email
          </button>
        )}
        <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-[#25D366] px-5 py-2.5 text-sm font-semibold text-white">
          WhatsApp help
        </a>
      </div>
      {resendMsg && <p className="mt-4 text-sm text-teal-700" role="status">{resendMsg}</p>}
      <p className="mt-8 text-sm text-muted">
        Already set your password? <Link href="/login" className="font-semibold text-teal-700 hover:underline">Log in to your portal</Link>
      </p>
    </div>
  );
}
