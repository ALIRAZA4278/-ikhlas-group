"use client";

import { useState, useTransition } from "react";
import { PasswordInput } from "@/components/PasswordInput";
import { checkPassword } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";

const input = "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink";

export function PasswordForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const password = String(fd.get("password"));
        const weak = checkPassword(password, 10);
        if (weak) return setMsg({ ok: false, text: weak });
        if (password !== fd.get("confirm")) return setMsg({ ok: false, text: "Passwords don't match." });
        start(async () => {
          const { error } = await createClient().auth.updateUser({ password });
          if (error) return setMsg({ ok: false, text: error.message.includes("different") ? "Choose a password different from your current one." : "Couldn't save your password. Please try again." });
          form.reset();
          setMsg({ ok: true, text: "Password saved. Use it next time you sign in." });
        });
      }}
    >
      <label className="block text-xs font-semibold text-slate-600">
        New password
        <PasswordInput name="password" autoComplete="new-password" minLength={10} required inputClassName={input} rulesMinLength={10} className="mt-1" />
      </label>
      <label className="block text-xs font-semibold text-slate-600">
        Confirm password
        <PasswordInput name="confirm" autoComplete="new-password" required inputClassName={input} className="mt-1" />
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60">
          {pending ? "Saving…" : "Save password"}
        </button>
        {msg && <p role="status" className={`text-sm ${msg.ok ? "text-teal-700" : "text-red-700"}`}>{msg.text}</p>}
      </div>
    </form>
  );
}
