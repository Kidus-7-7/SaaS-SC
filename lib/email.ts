/**
 * Email sending for alerts.
 *
 * It uses Resend (https://resend.com) with one API key. When RESEND_API_KEY is
 * not set, nothing is sent and the caller gets a clear reason. The site keeps
 * working: alerts are still recorded and shown in the dashboard.
 */

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendEmail(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, reason: 'RESEND_API_KEY is not set' };

  const from = process.env.ALERTS_FROM_EMAIL || 'Addis Balebet <onboarding@resend.dev>';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [input.to], subject: input.subject, text: input.text }),
    });
    if (!response.ok) return { ok: false, reason: `the email service returned ${response.status}` };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'the email service could not be reached' };
  }
}
