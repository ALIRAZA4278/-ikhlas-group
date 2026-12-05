"use client";

import { useState } from "react";
import { Field, Input, Select } from "@/components/form";
import type { Applicant } from "@/lib/portal";
import { Grid, StepCard, StepNav, SubHeading } from "./FormBits";
import { useAutosave } from "./useAutosave";

type Props = { applicant: Applicant; personal: Record<string, string>; locked: boolean };

export function PersonalStep({ applicant, personal: initial, locked }: Props) {
  const { save, state, error } = useAutosave();
  const [p, setP] = useState<Record<string, string>>(initial);
  const [core, setCore] = useState({ full_name: applicant.full_name, cnic: applicant.cnic ?? "", program: applicant.program });
  const [cnicErr, setCnicErr] = useState<string | null>(null);

  const savePersonal = (next: Record<string, string>) =>
    save((sb) => sb.from("applications").update({ personal: next }).eq("applicant_id", applicant.id));

  const saveCore = (patch: Partial<typeof core>) =>
    save((sb) => sb.from("applicants").update(patch).eq("id", applicant.id));

  // Text fields save on blur; selects/dates save on change.
  const text = (key: string) => ({
    value: p[key] ?? "",
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [key]: e.target.value }),
    onBlur: () => p[key] !== initial[key] && savePersonal(p),
  });
  const pick = (key: string) => ({
    value: p[key] ?? "",
    onChange: (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => {
      const next = { ...p, [key]: e.target.value };
      setP(next);
      savePersonal(next);
    },
  });

  return (
    <>
      <StepCard step={1} title="Program & personal details" intro="Enter your details exactly as they appear on your Matric certificate and CNIC / B-Form." state={state} error={error} locked={locked}>
        <SubHeading>Program</SubHeading>
        <Grid>
          <Field label="Program applying for" required htmlFor="program">
            <Select
              id="program"
              value={core.program}
              onChange={(e) => {
                const program = e.target.value as "DPT" | "BSN";
                setCore({ ...core, program });
                saveCore({ program });
              }}
            >
              <option value="DPT">Doctor of Physical Therapy (DPT) — 5 years</option>
              <option value="BSN">BS Nursing (BSN) — 4 years + internship</option>
            </Select>
          </Field>
        </Grid>

        <SubHeading>Applicant</SubHeading>
        <Grid>
          <div className="sm:col-span-2">
            <Field label="Full name (as per Matric certificate)" required htmlFor="full_name">
              <Input
                id="full_name"
                value={core.full_name}
                onChange={(e) => setCore({ ...core, full_name: e.target.value })}
                onBlur={() => core.full_name.trim().length >= 3 && core.full_name !== applicant.full_name && saveCore({ full_name: core.full_name.trim() })}
              />
            </Field>
          </div>
          <Field label="CNIC / B-Form number" required htmlFor="cnic" error={cnicErr ?? undefined} hint={`${core.cnic.length}/13 digits, numbers only`}>
            <Input
              id="cnic"
              inputMode="numeric"
              value={core.cnic}
              onChange={(e) => setCore({ ...core, cnic: e.target.value.replace(/\D/g, "").slice(0, 13) })}
              onBlur={() => {
                if (core.cnic && core.cnic.length !== 13) return setCnicErr("Must be exactly 13 digits.");
                setCnicErr(null);
                if (core.cnic !== (applicant.cnic ?? "")) saveCore({ cnic: core.cnic || null } as never);
              }}
            />
          </Field>
          <Field label="Date of birth" required htmlFor="dob">
            <Input id="dob" type="date" max={new Date().toISOString().slice(0, 10)} {...pick("dob")} />
          </Field>
          <Field label="Gender" required htmlFor="gender">
            <Select id="gender" {...pick("gender")}>
              <option value="">Select</option>
              <option>Male</option>
              <option>Female</option>
              <option>Other</option>
            </Select>
          </Field>
          <Field label="Marital status" required htmlFor="marital">
            <Select id="marital" {...pick("marital_status")}>
              <option value="">Select</option>
              <option>Single</option>
              <option>Married</option>
            </Select>
          </Field>
          <Field label="Nationality" htmlFor="nationality">
            <Input id="nationality" placeholder="Pakistani" {...text("nationality")} />
          </Field>
          <Field label="Domicile" htmlFor="domicile">
            <Input id="domicile" placeholder="e.g. Karachi, Sindh" {...text("domicile")} />
          </Field>
          <Field label="Religion" htmlFor="religion">
            <Input id="religion" {...text("religion")} />
          </Field>
          <Field label="Blood group" htmlFor="blood">
            <Select id="blood" {...pick("blood_group")}>
              <option value="">Select</option>
              {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "Don't know"].map((b) => (
                <option key={b}>{b}</option>
              ))}
            </Select>
          </Field>
        </Grid>

        <SubHeading>Parents / guardian</SubHeading>
        <Grid>
          <Field label="Father's / guardian's name" required htmlFor="father">
            <Input id="father" {...text("father_name")} />
          </Field>
          <Field label="Mother's name" htmlFor="mother">
            <Input id="mother" {...text("mother_name")} />
          </Field>
          <Field label="Father's profession" htmlFor="fprof">
            <Input id="fprof" {...text("father_profession")} />
          </Field>
          <Field label="Father's CNIC" htmlFor="fcnic" hint="13 digits, numbers only">
            <Input
              id="fcnic"
              inputMode="numeric"
              value={p.father_cnic ?? ""}
              onChange={(e) => setP({ ...p, father_cnic: e.target.value.replace(/\D/g, "").slice(0, 13) })}
              onBlur={() => p.father_cnic !== initial.father_cnic && savePersonal(p)}
            />
          </Field>
        </Grid>
      </StepCard>
      <StepNav step={1} />
    </>
  );
}
