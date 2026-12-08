"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Field } from "@/components/form";
import { PasswordInput } from "@/components/PasswordInput";
import { checkPassword } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";

export function SetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="mt-8 space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        const password = String(fd.get("password"));
        const weak = checkPassword(password, 8);
        if (weak) return setError(weak);
        if (password !== fd.get("confirm")) return setError("Passwords don't match.");
        setError(null);
        start(async () => {
          const supabase = createClient();
          const { error: err } = await supabase.auth.updateUser({ password });
          if (err) return setError(err.message.includes("different") ? "Choose a password different from your old one." : "Couldn't save your password. Please try again.");
          await supabase.rpc("mark_portal_activated");
          router.replace("/portal");
          router.refresh();
        });
      }}
    >
      <Field label="New password" htmlFor="pw">
        <PasswordInput id="pw" name="password" autoComplete="new-password" required minLength={8} rulesMinLength={8} />
      </Field>
      <Field label="Confirm password" htmlFor="pw2">
        <PasswordInput id="pw2" name="confirm" autoComplete="new-password" required />
      </Field>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <button disabled={pending} className="w-full rounded-full bg-accent py-3.5 text-sm font-bold text-navy-950 hover:bg-accent-600 disabled:opacity-60">
        {pending ? "Saving…" : "Save password & open my portal"}
      </button>
    </form>
  );
}
