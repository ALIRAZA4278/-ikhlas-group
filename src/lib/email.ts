import "server-only";
import nodemailer, { type Transporter } from "nodemailer";

/*
 * Email from the admin panel goes out through an SMTP mailbox with Nodemailer
 * (the cPanel mailbox, e.g. admissions@ikhlasedu.com on mail.ikhlasedu.com).
 * Server settings (.env.local on the server, never in the browser):
 *   SMTP_HOST=mail.ikhlasedu.com   SMTP_PORT=465   SMTP_USER=admissions@ikhlasedu.com   SMTP_PASS=...
 *   EMAIL_FROM="IKHLAS Admissions <admissions@ikhlasedu.com>"
 */

/** True once the SMTP settings and EMAIL_FROM are set on the server. */
export const emailReady = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS && process.env.EMAIL_FROM);

let transporter: Transporter | null = null;
function smtp() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 465 = SSL; 587 = STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 20_000,
    });
  }
  return transporter;
}

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Sends a plain message. Blank lines become paragraphs and links become clickable. */
export async function sendEmail({ to, subject, body }: { to: string; subject: string; body: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!emailReady()) return { ok: false, error: "Email sending isn't set up on this server yet." };
  // Reserved test domains (used by the automated tests) can never receive mail: don't spend the daily sending limit on them.
  if (/\.(test|example|invalid|localhost)$/i.test(to.trim())) return { ok: true, id: "skipped-test-address" };

  const paragraphs = escape(body)
    .split(/\r?\n(?:\r?\n)+/)
    .map((p) => `<p style="margin:0 0 16px">${p.replace(/\r?\n/g, "<br>").replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#0f766e">${u}</a>`)}</p>`)
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0f172a;max-width:560px">${paragraphs}</div>`;

  try {
    const info = await smtp().sendMail({
      from: process.env.EMAIL_FROM,
      to,
      replyTo: process.env.EMAIL_REPLY_TO || process.env.EMAIL_FROM,
      subject: subject.replace(/[\r\n]+/g, " "),
      text: body,
      html,
    });
    if (info.rejected?.length) {
      console.error("SMTP rejected", info.rejected, info.response);
      return { ok: false, error: "The mail server refused this address. Nothing was sent." };
    }
    return { ok: true, id: info.messageId };
  } catch (e) {
    const code = (e as { code?: string; responseCode?: number }).code;
    console.error("SMTP send failed", code, (e as Error).message);
    if (code === "EAUTH") return { ok: false, error: "The mailbox login on the server is wrong. Nothing was sent." };
    return { ok: false, error: "Couldn't confirm the email was sent. Check with the applicant before sending again." };
  }
}

/** Checks the SMTP login without sending anything (used by the setup check). */
export async function verifySmtp(): Promise<{ ok: boolean; error?: string }> {
  if (!emailReady()) return { ok: false, error: "SMTP settings are missing." };
  try {
    await smtp().verify();
    return { ok: true };
  } catch (e) {
    return { ok: false, error: `${(e as { code?: string }).code ?? ""} ${(e as Error).message}`.trim() };
  }
}
