"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { UserCheck } from "lucide-react";
import { signUpApplicant } from "./actions";
import { track } from "@/lib/pixel";
import { SIGNUP_EMAIL_KEY } from "./thank-you/SignupSuccess";
import { Field, Input, Select } from "@/components/form";
import { ATTRIBUTION_KEY } from "@/components/UtmCapture";
import { howHeardOptions } from "@/lib/site";

type Errors = Partial<Record<"name" | "mobile" | "email" | "program" | "city" | "cnic" | "consent", string>>;

function validate(f: FormData): Errors {
  const e: Errors = {};
  const name = String(f.get("name") ?? "").trim();
  const mobile = String(f.get("mobile") ?? "").replace(/[\s-]/g, "");
  const email = String(f.get("email") ?? "").trim();
  const cnic = String(f.get("cnic") ?? "");
  if (name.length < 3) e.name = "Enter your full name as on your Matric certificate.";
  if (!/^03\d{9}$/.test(mobile)) e.mobile = "Use the format 03XXXXXXXXX (11 digits).";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = "Enter a valid email — it becomes your portal login.";
  if (!f.get("program")) e.program = "Choose a program.";
  if (!String(f.get("city") ?? "").trim()) e.city = "Enter your city.";
  if (cnic.length !== 13) e.cnic = cnic ? "CNIC / B-Form must be 13 digits." : "Enter your CNIC or B-Form number.";
  if (!f.get("consent")) e.consent = "Please agree so our admission team can contact you.";
  return e;
}

export function ApplyForm({ defaultProgram }: { defaultProgram?: string }) {
  const [errors, setErrors] = useState<Errors>({});
  const [cnic, setCnic] = useState("");
  const router = useRouter();
  const [exists, setExists] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (exists)
    return (
      <div className="py-6 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          <UserCheck className="h-8 w-8" aria-hidden />
        </span>
        <h2 className="mt-6 text-2xl font-bold text-navy-900">You&apos;re already registered</h2>
        <p className="mx-auto mt-3 max-w-sm text-muted">
          An application already exists with this email or mobile number. Log in to continue where you left off.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/login" className="rounded-full bg-navy-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-navy-800">
            Log in
          </Link>
          <Link href="/login?mode=reset" className="rounded-full border border-line px-6 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-50">
            Reset password
          </Link>
          <button onClick={() => setExists(false)} className="px-3 py-2.5 text-sm font-semibold text-teal-700 hover:underline">
            Use different details
          </button>
        </div>
      </div>
    );

  return (
    <form
      noValidate
      className="grid gap-5 sm:grid-cols-2"
      onSubmit={(ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        const errs = validate(fd);
        setErrors(errs);
        if (Object.keys(errs).length) {
          const first = ev.currentTarget.querySelector<HTMLElement>(`[name="${Object.keys(errs)[0]}"]`);
          first?.focus();
          return;
        }
        // Attach first-touch attribution (UTM, click IDs, landing page) captured by <UtmCapture />.
        try {
          const attribution = JSON.parse(localStorage.getItem(ATTRIBUTION_KEY) ?? "{}") as Record<string, string>;
          Object.entries(attribution).forEach(([k, v]) => fd.set(k, v));
        } catch {
          /* storage blocked */
        }
        fd.set("device", /Mobi/i.test(navigator.userAgent) ? "mobile" : "desktop");
        setFormError(null);
        startTransition(async () => {
          const r = await signUpApplicant(fd);
          if (r.status === "ok") {
            const w = window as unknown as { gtag?: (...a: unknown[]) => void };
            w.gtag?.("event", "generate_lead", { program: fd.get("program") });
            // The only Lead in the site: fires after the server confirms the application was saved, at most once per
            // email in this browser, with eventID app_<applicant no.> so Meta drops any repeat of the same application.
            track("Lead", { content_name: fd.get("program") }, `lead:${r.email}`, r.applicantNo ? `app_${r.applicantNo}` : undefined);
            try {
              sessionStorage.setItem(SIGNUP_EMAIL_KEY, r.email);
            } catch {
              /* storage blocked: thank-you page shows a generic message */
            }
            // New URL so Meta / Google can count sign-ups as a page-view conversion.
            router.push("/apply/thank-you");
          } else if (r.status === "exists") setExists(true);
          else setFormError(r.message);
        });
      }}
    >
      <div className="sm:col-span-2">
        <Field label="Full name" required htmlFor="name" hint="As written on your Matric certificate" error={errors.name}>
          <Input id="name" name="name" autoComplete="name" aria-invalid={!!errors.name} aria-describedby={errors.name ? "name-error" : undefined} />
        </Field>
      </div>
      <Field label="Mobile number" required htmlFor="mobile" error={errors.mobile}>
        <Input id="mobile" name="mobile" type="tel" inputMode="numeric" placeholder="03XXXXXXXXX" autoComplete="tel" maxLength={12} aria-invalid={!!errors.mobile} />
      </Field>
      <Field label="Email" required htmlFor="email" error={errors.email}>
        <Input id="email" name="email" type="email" autoComplete="email" placeholder="you@example.com" aria-invalid={!!errors.email} />
      </Field>
      <Field label="Program" required htmlFor="program" error={errors.program}>
        <Select id="program" name="program" defaultValue={defaultProgram ?? ""} aria-invalid={!!errors.program}>
          <option value="" disabled>Select a program</option>
          <option value="DPT">Doctor of Physical Therapy (DPT)</option>
          <option value="BSN">BS Nursing (BSN)</option>
        </Select>
      </Field>
      <Field label="City" required htmlFor="city" error={errors.city}>
        <Input id="city" name="city" placeholder="Enter your city" autoComplete="address-level2" aria-invalid={!!errors.city} />
      </Field>
      <Field
        label="CNIC / B-Form"
        required
        htmlFor="cnic"
        error={errors.cnic}
        hint={<span className="flex justify-between"><span>Numbers only, no dashes</span><span className="tabular-nums">{cnic.length}/13</span></span>}
      >
        <Input
          id="cnic"
          name="cnic"
          inputMode="numeric"
          value={cnic}
          onChange={(e) => setCnic(e.target.value.replace(/\D/g, "").slice(0, 13))}
          aria-invalid={!!errors.cnic}
        />
      </Field>
      <Field label="How did you hear about IKHLAS? (optional)" htmlFor="how_heard">
        <Select id="how_heard" name="how_heard" defaultValue="">
          <option value="">Prefer not to say</option>
          {howHeardOptions.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </Select>
      </Field>

      <div className="sm:col-span-2">
        <label className="flex items-start gap-3 text-sm text-slate-700">
          <input type="checkbox" name="consent" className="mt-0.5 h-5 w-5 shrink-0 rounded accent-teal-700" aria-invalid={!!errors.consent} />
          <span>I agree to be contacted by the IKHLAS admission team by phone, WhatsApp and email about my application.</span>
        </label>
        {errors.consent && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.consent}</p>}
      </div>

      {formError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-700 sm:col-span-2">
          {formError}
        </p>
      )}
      <button
        disabled={pending}
        className="rounded-full bg-accent px-6 py-3.5 text-base font-bold text-navy-950 shadow-lg shadow-amber-500/20 transition hover:bg-accent-600 disabled:opacity-70 sm:col-span-2"
      >
        {pending ? "Creating your account…" : "Create my applicant account"}
      </button>
      <p className="text-center text-xs text-muted sm:col-span-2">
        Takes under a minute. You&apos;ll get an email to set your password and open your admission portal.
      </p>
    </form>
  );
}
