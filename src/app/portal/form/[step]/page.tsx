import { notFound } from "next/navigation";
import { applicationSummary } from "@/lib/application-summary";
import { DOC_TYPES, stepBySlug } from "@/lib/form-config";
import { loadApplication } from "@/lib/portal";
import { AcademicsStep } from "../AcademicsStep";
import { ContactStep } from "../ContactStep";
import { DocumentsStep } from "../DocumentsStep";
import { ExperienceStep } from "../ExperienceStep";
import { PersonalStep } from "../PersonalStep";
import { ReviewStep, type ReviewSection } from "../ReviewStep";

export async function generateMetadata({ params }: PageProps<"/portal/form/[step]">) {
  const { step } = await params;
  return { title: stepBySlug(step)?.title ?? "Admission form" };
}

export default async function FormStepPage({ params }: PageProps<"/portal/form/[step]">) {
  const { step } = await params;
  const meta = stepBySlug(step);
  if (!meta) notFound();

  const { applicant, application, academics, employment, documents, progress } = await loadApplication();
  const locked = application.locked;
  const p = application.personal ?? {};
  const c = application.contact ?? {};

  switch (meta.slug) {
    case "personal":
      return <PersonalStep key={applicant.id} applicant={applicant} personal={p} locked={locked} />;
    case "contact":
      return <ContactStep applicant={applicant} contact={c} locked={locked} />;
    case "academics":
      return <AcademicsStep applicantId={applicant.id} program={applicant.program} rows={academics} dob={p.dob} locked={locked} />;
    case "experience":
      return <ExperienceStep applicantId={applicant.id} rows={employment} personal={p} locked={locked} />;
    case "documents":
      return (
        <DocumentsStep
          applicantId={applicant.id}
          required={progress?.required_docs ?? []}
          documents={documents}
          hasExperience={employment.length > 0}
          locked={locked}
        />
      );
    case "review": {
      const docs = new Map(documents.map((d) => [d.doc_type, d.status]));
      const sections: ReviewSection[] = [
        ...applicationSummary({ applicant, personal: p, contact: c, academics, employment }),
        {
          step: 5,
          slug: "documents",
          title: "Documents",
          rows: (progress?.required_docs ?? []).map((t) => {
            const s = docs.get(t);
            return [DOC_TYPES[t]?.label ?? t, s === "approved" ? "Approved" : s === "reupload_requested" ? "Re-upload needed" : s ? "Uploaded" : ""] as [string, string];
          }),
        },
      ];
      return <ReviewStep sections={sections} progress={progress} locked={locked} submittedAt={application.submitted_at} />;
    }
  }
}
