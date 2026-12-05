"use client";

import { useState } from "react";
import { Field, Input, Select, Textarea } from "@/components/form";

// TODO(phase 1b): post to a server action that stores the enquiry and emails admissions.
export function ContactForm() {
  const [sent, setSent] = useState(false);

  if (sent)
    return (
      <p className="mt-8 rounded-2xl bg-teal-50 p-6 text-teal-700">
        Thanks — this form isn&apos;t connected yet. Until it is, please call or WhatsApp the admission office.
      </p>
    );

  return (
    <form
      className="mt-8 grid gap-5 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault();
        setSent(true);
      }}
    >
      <Field label="Full name" required htmlFor="c-name">
        <Input id="c-name" name="name" required autoComplete="name" />
      </Field>
      <Field label="Mobile" required htmlFor="c-mobile">
        <Input id="c-mobile" name="mobile" type="tel" required inputMode="numeric" placeholder="03XXXXXXXXX" autoComplete="tel" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Email" htmlFor="c-email">
          <Input id="c-email" name="email" type="email" autoComplete="email" />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Topic" htmlFor="c-topic">
          <Select id="c-topic" name="topic" defaultValue="Admissions">
            <option>Admissions</option>
            <option>DPT program</option>
            <option>BS Nursing program</option>
            <option>Fees &amp; scholarships</option>
            <option>Other</option>
          </Select>
        </Field>
      </div>
      <div className="sm:col-span-2">
        <Field label="Message" required htmlFor="c-msg">
          <Textarea id="c-msg" name="message" rows={4} required />
        </Field>
      </div>
      <button className="rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800 sm:col-span-2 sm:justify-self-start">
        Send message
      </button>
    </form>
  );
}
