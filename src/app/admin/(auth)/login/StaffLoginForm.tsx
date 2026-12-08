"use client";

import { useActionState, useState } from "react";
import { Field, Input } from "@/components/form";
import { PasswordInput } from "@/components/PasswordInput";
import { staffMagicLink, staffPasswordLogin } from "./actions";

export function StaffLoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<"password" | "link">("password");
  const [pwState, pwAction, pwPending] = useActionState(staffPasswordLogin, null);
  const [linkState, linkAction, linkPending] = useActionState(staffMagicLink, null);

  if (mode === "link") {
    return (
      <form action={linkAction} className="mt-8 space-y-5">
        <Field label="Work email" htmlFor="link-email" hint="First time here, or forgot your password? We'll email you a sign-in link.">
          <Input id="link-email" name="email" type="email" autoComplete="email" required />
        </Field>
        {linkState?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{linkState.error}</p>}
        {linkState?.sent && <p role="status" className="rounded-xl bg-teal-50 p-3 text-sm text-teal-800">{linkState.sent}</p>}
        <button disabled={linkPending} className="w-full rounded-xl bg-navy-900 py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60">
          {linkPending ? "Sending…" : "Email me a sign-in link"}
        </button>
        <button type="button" onClick={() => setMode("password")} className="w-full text-sm font-semibold text-teal-700 hover:underline">
          Use password instead
        </button>
      </form>
    );
  }

  return (
    <form action={pwAction} className="mt-8 space-y-5">
      <input type="hidden" name="next" value={next ?? "/admin"} />
      <Field label="Work email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="username" required />
      </Field>
      <Field label="Password" htmlFor="password">
        <PasswordInput id="password" name="password" autoComplete="current-password" required />
      </Field>
      {pwState?.error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{pwState.error}</p>}
      <button disabled={pwPending} className="w-full rounded-xl bg-navy-900 py-3 text-sm font-bold text-white hover:bg-navy-800 disabled:opacity-60">
        {pwPending ? "Signing in…" : "Sign in"}
      </button>
      <button type="button" onClick={() => setMode("link")} className="w-full text-sm font-semibold text-teal-700 hover:underline">
        First time, or forgot password? Get a sign-in link
      </button>
    </form>
  );
}
