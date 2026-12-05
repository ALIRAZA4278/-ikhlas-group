import { redirect } from "next/navigation";
import { FORM_STEPS } from "@/lib/form-config";
import { loadApplication } from "@/lib/portal";

// /portal/form → first incomplete step.
export default async function FormIndex() {
  const { progress } = await loadApplication();
  const done = new Set(progress?.steps ?? []);
  const first = FORM_STEPS.find((s) => !done.has(s.n)) ?? FORM_STEPS[5];
  redirect(`/portal/form/${first.slug}`);
}
