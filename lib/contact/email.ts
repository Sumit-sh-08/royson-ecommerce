// Pure HTML/text email composition for contact enquiries.
import type { ContactPayload } from "./validation";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildContactEmail(
  payload: ContactPayload,
  meta: { submittedAt: string; toEmail: string },
): { subject: string; html: string; text: string } {
  const safeSubject = payload.subject.replace(/[\r\n]+/g, " ").trim();
  const subject = payload.orderNumber
    ? `[ROYSON] ${safeSubject} (Order ${payload.orderNumber})`
    : `[ROYSON] ${safeSubject}`;

  const rows: { label: string; value: string }[] = [
    { label: "Name", value: payload.fullName },
    { label: "Email", value: payload.email },
    ...(payload.phone ? [{ label: "Phone", value: payload.phone }] : []),
    ...(payload.orderNumber
      ? [{ label: "Order number", value: payload.orderNumber }]
      : []),
    { label: "Subject", value: payload.subject },
  ];

  const htmlRows = rows
    .map(
      (row) =>
        `<tr><td style="padding:6px 16px 6px 0;color:#6b6b6b;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;vertical-align:top;white-space:nowrap;">${escapeHtml(
          row.label,
        )}</td><td style="padding:6px 0;color:#191919;font-size:14px;">${escapeHtml(
          row.value,
        )}</td></tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(subject)}</title>
  </head>
  <body style="margin:0;padding:24px;background:#f7f6f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#191919;">
    <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #e7e3da;">
      <div style="padding:24px 28px;border-bottom:1px solid #e7e3da;">
        <p style="margin:0;font-size:11px;letter-spacing:0.22em;color:#6b6b6b;">ROYSON CONTACT ENQUIRY</p>
        <h1 style="margin:8px 0 0;font-size:22px;font-weight:500;">${escapeHtml(
          payload.subject,
        )}</h1>
      </div>
      <div style="padding:20px 28px;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:collapse;">
          ${htmlRows}
        </table>
        <div style="margin-top:20px;padding-top:20px;border-top:1px solid #e7e3da;">
          <p style="margin:0 0 8px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#6b6b6b;">Message</p>
          <div style="font-size:14px;line-height:1.65;color:#191919;white-space:pre-wrap;">${escapeHtml(
            payload.message,
          )}</div>
        </div>
      </div>
      <div style="padding:16px 28px;border-top:1px solid #e7e3da;color:#6b6b6b;font-size:12px;line-height:1.6;">
        <p style="margin:0;">Reply directly to this email to respond to ${escapeHtml(
          payload.fullName,
        )} at ${escapeHtml(payload.email)}.</p>
        <p style="margin:4px 0 0;">Submitted ${escapeHtml(meta.submittedAt)} via the ROYSON contact form.</p>
      </div>
    </div>
  </body>
</html>`;

  const textRows = rows.map((row) => `${row.label}: ${row.value}`).join("\n");
  const text = [
    "ROYSON CONTACT ENQUIRY",
    "",
    textRows,
    "",
    "Message:",
    payload.message,
    "",
    "---",
    `Reply directly to this email to respond to ${payload.fullName} at ${payload.email}.`,
    `Submitted ${meta.submittedAt} via the ROYSON contact form.`,
  ].join("\n");

  return { subject, html, text };
}
