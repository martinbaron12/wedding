import { operator } from "./operator";

/**
 * Odosielanie e-mailov cez Resend (https://resend.com) — iba HTTP API,
 * žiadna závislosť. Potrebné env premenné:
 *
 *   RESEND_API_KEY   re_…
 *   EMAIL_FROM       odosielateľ z overenej domény v Resend,
 *                    napr. „Svadobná stránka <noreply@tvojadomena.sk>“
 *
 * Bez RESEND_API_KEY sa e-mail iba vypíše do konzoly (lokálny vývoj),
 * aby sa dal napr. odkaz na obnovenie hesla skopírovať z terminálu.
 *
 * Odoslanie nikdy nevyhodí chybu — e-mail je doplnok, nesmie zhodiť
 * registráciu, platbu ani RSVP. Volaj ideálne v `after()` (next/server).
 */

export type Email = {
  to: string | string[];
  subject: string;
  /** Odseky textu (už bezpečné HTML — dynamické hodnoty prežeň cez `esc`). */
  paragraphs: string[];
  /** Hlavné tlačidlo. */
  button?: { label: string; url: string };
  replyTo?: string;
};

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

/** Escapuje text na vloženie do HTML e-mailu. */
export function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendEmail(email: Email): Promise<boolean> {
  const to = (Array.isArray(email.to) ? email.to : [email.to]).filter(Boolean);
  if (to.length === 0) return false;

  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.info(
      `[e-mail – RESEND_API_KEY nie je nastavený, neodoslané]\nKomu: ${to.join(", ")}\nPredmet: ${email.subject}\n${toText(email)}\n`,
    );
    return false;
  }

  const op = operator();
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || `${op.product} <onboarding@resend.dev>`,
        to,
        subject: email.subject,
        html: toHtml(email),
        text: toText(email),
        reply_to: email.replyTo ?? process.env.SUPPORT_EMAIL ?? undefined,
      }),
    });
    if (!res.ok) {
      console.error("Odoslanie e-mailu zlyhalo", res.status, await res.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("Odoslanie e-mailu zlyhalo", err);
    return false;
  }
}

function toText(email: Email): string {
  const strip = (html: string) =>
    html
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&");
  const parts = email.paragraphs.map(strip);
  if (email.button) parts.push(`${email.button.label}: ${email.button.url}`);
  parts.push(`—\n${operator().product}`);
  return parts.join("\n\n");
}

function toHtml(email: Email): string {
  const op = operator();
  const paragraphs = email.paragraphs
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${p}</p>`)
    .join("");
  const button = email.button
    ? `<p style="margin:24px 0"><a href="${esc(email.button.url)}" style="display:inline-block;background:#5e88ba;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">${esc(email.button.label)}</a></p>
       <p style="margin:0 0 16px;font-size:12px;color:#64748b;word-break:break-all">Ak tlačidlo nefunguje, skopíruj do prehliadača:<br>${esc(email.button.url)}</p>`
    : "";
  return `<!doctype html><html lang="sk"><body style="margin:0;background:#f1f6fa;padding:24px;font-family:Georgia,'Times New Roman',serif;color:#1e293b">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px;border:1px solid #d6eaf5">
    <p style="margin:0 0 24px;font-size:20px;color:#4a6399">${esc(op.product)}</p>
    <div style="font-family:Helvetica,Arial,sans-serif;font-size:15px">${paragraphs}${button}</div>
  </div>
  <p style="max-width:560px;margin:16px auto 0;font-family:Helvetica,Arial,sans-serif;font-size:11px;color:#94a3b8;text-align:center">
    ${esc(op.name)} · ${esc(op.address)} · ${esc(op.email)}
  </p>
</body></html>`;
}
