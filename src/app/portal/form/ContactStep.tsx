"use client";

import { useState } from "react";
import { Field, Input, Textarea } from "@/components/form";
import type { Applicant } from "@/lib/portal";
import { Grid, StepCard, StepNav, SubHeading } from "./FormBits";
import { useAutosave } from "./useAutosave";

type Props = { applicant: Applicant; contact: Record<string, string>; locked: boolean };

const phone = (v: string) => v.replace(/[^\d]/g, "").slice(0, 11);

export function ContactStep({ applicant, contact: initial, locked }: Props) {
  const { save, state, error } = useAutosave();
  const [c, setC] = useState<Record<string, string>>(initial);
  const [mobile, setMobile] = useState(applicant.mobile);
  const [mobileErr, setMobileErr] = useState<string | null>(null);

  const saveContact = (next: Record<string, string>) =>
    save((sb) => sb.from("applications").update({ contact: next }).eq("applicant_id", applicant.id));

  const text = (key: string, transform?: (v: string) => string) => ({
    value: c[key] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setC({ ...c, [key]: transform ? transform(e.target.value) : e.target.value }),
    onBlur: () => c[key] !== initial[key] && saveContact(c),
  });

  const same = c.same_as_permanent === "true";

  return (
    <>
      <StepCard step={2} title="Contact details" intro="We'll use these to reach you about your application." state={state} error={error} locked={locked}>
        <SubHeading>Address</SubHeading>
        <div className="space-y-5">
          <Field label="Permanent address" required htmlFor="perm">
            <Textarea id="perm" rows={2} {...text("permanent_address")} />
          </Field>
          <label className="flex items-center gap-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              className="h-5 w-5 rounded accent-teal-700"
              checked={same}
              onChange={(e) => {
                const next = { ...c, same_as_permanent: String(e.target.checked), present_address: e.target.checked ? c.permanent_address ?? "" : c.present_address ?? "" };
                setC(next);
                saveContact(next);
              }}
            />
            Present address is the same as permanent
          </label>
          {!same && (
            <Field label="Present address" htmlFor="present">
              <Textarea id="present" rows={2} {...text("present_address")} />
            </Field>
          )}
        </div>

        <SubHeading>Phone & email</SubHeading>
        <Grid>
          <Field label="Mobile number" required htmlFor="mobile" error={mobileErr ?? undefined} hint="03XXXXXXXXX">
            <Input
              id="mobile"
              inputMode="numeric"
              value={mobile}
              onChange={(e) => setMobile(phone(e.target.value))}
              onBlur={() => {
                if (!/^03\d{9}$/.test(mobile)) return setMobileErr("Use the format 03XXXXXXXXX.");
                setMobileErr(null);
                if (mobile !== applicant.mobile) save((sb) => sb.from("applicants").update({ mobile }).eq("id", applicant.id));
              }}
            />
          </Field>
          <Field label="WhatsApp number" htmlFor="wa" hint="Leave blank if same as mobile">
            <Input id="wa" inputMode="numeric" {...text("whatsapp", phone)} />
          </Field>
          <Field label="Email" htmlFor="email" hint="This is your login — contact admissions to change it.">
            <Input id="email" value={applicant.email} readOnly disabled className="bg-paper" />
          </Field>
          <Field label="Guardian's mobile" htmlFor="gm">
            <Input id="gm" inputMode="numeric" {...text("guardian_mobile", phone)} />
          </Field>
        </Grid>

        <SubHeading>Emergency contact</SubHeading>
        <Grid>
          <Field label="Name" htmlFor="ename">
            <Input id="ename" {...text("emergency_name")} />
          </Field>
          <Field label="Relationship" htmlFor="erel">
            <Input id="erel" placeholder="e.g. Uncle" {...text("emergency_relation")} />
          </Field>
          <Field label="Phone" htmlFor="ephone">
            <Input id="ephone" inputMode="numeric" {...text("emergency_phone", phone)} />
          </Field>
        </Grid>
      </StepCard>
      <StepNav step={2} />
    </>
  );
}
