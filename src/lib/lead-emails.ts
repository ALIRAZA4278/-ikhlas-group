import type { Stage } from "@/lib/admin-labels";

type Lead = { full_name: string; applicant_no: string; program: "DPT" | "BSN"; stage: Stage };

/** The ready-made reminder. Its wording follows how far the applicant has got. */
export function reminderEmail(lead: Lead, percent: number, site: string): { subject: string; body: string } {
  const program = lead.program === "DPT" ? "Doctor of Physical Therapy (DPT)" : "BS Nursing";
  const login = `${site}/login`;
  const [subject, message] = ((): [string, string] => {
    switch (lead.stage) {
      case "signed_up":
        return ["Finish setting up your IKHLAS admission portal", `You signed up for ${program} but haven't opened your admission portal yet. Enter this email address here and we'll send you a login link:\n${login}?mode=link`];
      case "portal_activated":
      case "form_in_progress":
        return [
          "Your IKHLAS admission form isn't finished yet",
          percent > 0
            ? `Your admission form for ${program} is ${percent}% complete. Your answers are saved, so you can carry on where you stopped:\n${login}`
            : `You haven't started your admission form for ${program} yet. You can fill it in here, and your answers save as you go:\n${login}`,
        ];
      case "form_submitted":
        return ["Your IKHLAS application is waiting for the fee receipt", `We've received your admission form for ${program}. The next step is to pay the fee and upload your receipt. The amount and bank details are in your portal:\n${login}`];
      default:
        return ["Your IKHLAS application", `This is a reminder about your application for ${program}. You can see its current status and any next steps in your portal:\n${login}`];
    }
  })();
  return {
    subject,
    body: `Assalam-o-Alaikum ${lead.full_name.split(" ")[0]},\n\n${message}\n\nYour applicant number is ${lead.applicant_no}. If you need help, reply to this email or WhatsApp us on 0345 9599914.\n\nIKHLAS Admissions`,
  };
}

/** Sent when staff set up a portal login. Deliberately leaves the password out of the email. */
export function portalReadyEmail(lead: { full_name: string; applicant_no: string }, loginEmail: string, site: string): { subject: string; body: string } {
  return {
    subject: "Your IKHLAS admission portal is ready",
    body: `Assalam-o-Alaikum ${lead.full_name.split(" ")[0]},\n\nYour admission portal is ready. Sign in here:\n${site}/login\n\nYour login email: ${loginEmail}\nYour password: use the temporary password our admission team gave you. You'll choose your own when you sign in.\n\nDon't have the password? Set a new one here:\n${site}/login?mode=reset\n\nYour applicant number is ${lead.applicant_no}. If you need help, reply to this email or WhatsApp us on 0345 9599914.\n\nIKHLAS Admissions`,
  };
}
