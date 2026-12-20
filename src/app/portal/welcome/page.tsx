import { requireApplicant } from "@/lib/portal";
import { SetPasswordForm } from "./SetPasswordForm";

export const metadata = { title: "Set your password" };

export default async function WelcomePage({ searchParams }: PageProps<"/portal/welcome">) {
  const { applicant } = await requireApplicant({ allowTemporaryPassword: true });
  const sp = await searchParams;
  const isReset = !!sp.reset;
  const firstName = applicant?.full_name.split(" ")[0];

  return (
    <div className="mx-auto max-w-md px-5 py-16">
      <div className="rounded-[2rem] bg-white p-8 shadow-xl shadow-navy-900/5 sm:p-10">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-700">
          {isReset ? "Password reset" : "Step 1 of your application"}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold text-navy-900">
          {isReset ? "Choose a new password" : `Welcome${firstName ? `, ${firstName}` : ""}!`}
        </h1>
        <p className="mt-2 text-sm text-muted">
          {isReset
            ? "Set a new password for your admission portal."
            : "Your email is verified. Set a password so you can log back in any time and continue your form."}
        </p>
        {applicant && !isReset && (
          <p className="mt-4 rounded-xl bg-paper p-3 text-sm text-slate-700">
            Applicant no. <strong className="font-mono text-navy-900">{applicant.applicant_no}</strong> · {applicant.program === "DPT" ? "Doctor of Physical Therapy" : "BS Nursing"}
          </p>
        )}
        <SetPasswordForm />
      </div>
    </div>
  );
}
