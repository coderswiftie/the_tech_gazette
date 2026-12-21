export interface AlertEmailPayload {
  subject: string;
  body: string;
}

/**
 * Sends operational alerts to EDITOR_EMAILS via Resend if ALERT_EMAIL_API_KEY is configured.
 * Logs clearly and never throws so alert delivery never masks the underlying error report.
 */
export async function sendAlertEmail(payload: AlertEmailPayload): Promise<boolean> {
  const apiKey = process.env.ALERT_EMAIL_API_KEY?.trim();
  const editorEmails = (process.env.EDITOR_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim())
    .filter(Boolean);

  if (!apiKey || editorEmails.length === 0) {
    console.warn("[alert] Skipping email alert (ALERT_EMAIL_API_KEY or EDITOR_EMAILS unset):", payload.subject);
    return false;
  }

  const from =
    process.env.ALERT_EMAIL_FROM?.trim() ||
    process.env.CONTACT_EMAIL?.trim() ||
    "alerts@tomorrowinc.example";

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: editorEmails,
        subject: `[The Tech Gazette] ${payload.subject}`,
        text: payload.body,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      console.error(`[alert] Email provider returned HTTP ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[alert] Failed to send email alert:", err);
    return false;
  }
}
