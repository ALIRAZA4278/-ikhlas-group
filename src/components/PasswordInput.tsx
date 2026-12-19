"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { Check, Eye, EyeOff, X } from "lucide-react";
import { passwordRules } from "@/lib/password";

const base =
  "w-full rounded-xl border border-line bg-white px-4 py-3 text-[15px] text-ink outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20 aria-[invalid=true]:border-red-500";

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** Replaces the default input styling (e.g. the denser admin inputs). */
  inputClassName?: string;
  /** Show the live password-rules checklist with this minimum length. */
  rulesMinLength?: number;
};

// Password field with a show/hide (eye) button and an optional live rules checklist.
export function PasswordInput({ inputClassName, className, rulesMinLength, onChange, ...props }: Props) {
  const [show, setShow] = useState(false);
  const [value, setValue] = useState("");
  const ref = useRef<HTMLInputElement>(null);
  const rules = rulesMinLength ? passwordRules(rulesMinLength) : [];

  // Keep the checklist in sync when the surrounding form is reset (e.g. after a successful submit).
  useEffect(() => {
    const form = ref.current?.form;
    if (!form) return;
    const onReset = () => setValue("");
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, []);

  return (
    <div className={className}>
      <div className="relative">
        <input
          {...props}
          ref={ref}
          type={show ? "text" : "password"}
          onChange={(e) => {
            setValue(e.target.value);
            onChange?.(e);
          }}
          className={`${inputClassName ?? base} pr-12`}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-xl text-slate-500 hover:text-navy-900 focus-visible:outline-2 focus-visible:outline-teal-600"
        >
          {show ? <EyeOff className="h-5 w-5" aria-hidden /> : <Eye className="h-5 w-5" aria-hidden />}
        </button>
      </div>
      {rules.length > 0 && (
        <ul className="mt-2 grid gap-1 text-xs sm:grid-cols-2" aria-label="Password requirements">
          {rules.map((r) => {
            const ok = r.test(value);
            return (
              <li key={r.label} className={`flex items-center gap-1.5 font-normal ${ok ? "text-teal-700" : "text-slate-500"}`}>
                {ok ? <Check className="h-3.5 w-3.5" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
                {r.label}
                <span className="sr-only">{ok ? "(met)" : "(not met)"}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
