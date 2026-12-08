"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field, Input } from "@/components/form";
import { PasswordInput } from "@/components/PasswordInput";
import { createClient } from "@/lib/supabase/client";

type Mode = "password" | "link" | "reset";

export function LoginForm({ next, initialMode, linkError }: { next: string; initialMode: Mode; linkError: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(
    linkError ? { kind: "err", text: "That link has expired or was opened in a different browser. Request a new one below." } : null,
  );
  const [pending, start] = useTransition();

  const callback = (to: string) => `${window.location.origin}/auth/callback?next=${encodeURIComponent(to)}`;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    setMsg(null);

    start(async () => {
      const supabase = createClient();
      if (mode === "password") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return setMsg({ kind: "err", text: "Email or password is incorrect." });
        router.replace(next);
        router.refresh();
      } else if (mode === "link") {
        const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: callback(next) } });
        setMsg(
          error && error.status === 429
            ? { kind: "err", text: "Please wait a minute before requesting another link." }
            : { kind: "ok", text: "If an account exists for this email, a login link is on its way." },
        );
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: callback("/portal/welcome?reset=1") });
        setMsg(
          error && error.status === 429
            ? { kind: "err", text: "Please wait a minute before trying again." }
            : { kind: "ok", text: "If an account exists for this email, a password reset link is on its way." },
        );
      }
    });
  }

  const titles: Record<Mode, [string, string]> = {
    password: ["Welcome back", "Log in to continue your application where you left off."],
    link: ["Email me a login link", "We'll send a one-time link — no password needed."],
    reset: ["Reset your password", "Enter your email and we'll send a link to set a new password."],
  };

  return (
    <>
      <h1 className="mt-2 text-3xl font-extrabold text-navy-900">{titles[mode][0]}</h1>
      <p className="mt-2 text-sm text-muted">{titles[mode][1]}</p>
      <form className="mt-8 space-y-5" onSubmit={submit}>
        <Field label="Email" htmlFor="l-email">
          <Input id="l-email" name="email" type="email" required autoComplete="email" />
        </Field>
        {mode === "password" && (
          <Field label="Password" htmlFor="l-pass">
            <PasswordInput id="l-pass" name="password" required autoComplete="current-password" />
          </Field>
        )}
        {msg && (
          <p role="status" className={`rounded-xl p-3 text-sm ${msg.kind === "ok" ? "bg-teal-50 text-teal-700" : "bg-red-50 text-red-700"}`}>
            {msg.text}
          </p>
        )}
        <button disabled={pending} className="w-full rounded-full bg-navy-900 py-3 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
          {pending ? "Please wait…" : mode === "password" ? "Log in" : mode === "link" ? "Send login link" : "Send reset link"}
        </button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
        {mode !== "password" && (
          <button onClick={() => { setMode("password"); setMsg(null); }} className="font-semibold text-teal-700 hover:underline">Log in with password</button>
        )}
        {mode !== "link" && (
          <button onClick={() => { setMode("link"); setMsg(null); }} className="font-semibold text-teal-700 hover:underline">Email me a login link</button>
        )}
        {mode !== "reset" && (
          <button onClick={() => { setMode("reset"); setMsg(null); }} className="font-semibold text-teal-700 hover:underline">Forgot password?</button>
        )}
      </div>
      <p className="mt-8 border-t border-line pt-6 text-center text-sm text-muted">
        New applicant? <Link href="/apply" className="font-semibold text-teal-700 hover:underline">Create your account</Link>
      </p>
    </>
  );
}
