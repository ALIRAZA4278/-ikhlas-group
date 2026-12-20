import "server-only";

/** True once RESEND_API_KEY and EMAIL_FROM are set on the server. */
export const emailReady = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Sends a plain message through Resend. Blank lines become paragraphs and links become clickable. */
export async function sendEmail({ to, subject, body }: { to: string; subject: string; body: string }): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!emailReady()) return { ok: false, error: "Email sending isn't set up on this server yet." };

  const paragraphs = escape(body)
    .split(/\r?\n(?:\r?\n)+/)
    .map((p) => `<p style="margin:0 0 16px">${p.replace(/\r?\n/g, "<br>").replace(/https?:\/\/[^\s<]+/g, (u) => `<a href="${u}" style="color:#0f766e">${u}</a>`)}</p>`)
    .join("");
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#0f172a;max-width:560px">${paragraphs}</div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject: subject.replace(/[\r\n]+/g, " "), text: body, html }),
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !json.id) {
      console.error("Resend error", res.status, json.message);
      return { ok: false, error: "The email service refused this email. Nothing was sent." };
    }
    return { ok: true, id: json.id };
  } catch (e) {
    console.error("Resend request failed", e);
    return { ok: false, error: "Couldn't confirm the email was sent. Check with the applicant before sending again." };
  }
}
