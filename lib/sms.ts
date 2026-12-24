/**
 * SMS sending for notices.
 *
 * It uses Sent (https://sent.dm) with one API key and a project id. When the
 * key is not set, nothing is sent and the caller gets a clear reason. The site
 * keeps working: notices are still recorded and shown in the dashboard.
 */

export function smsConfigured() {
  return Boolean(process.env.SENT_API_KEY && process.env.SENT_PROJECT_ID);
}

export async function sendSms(input: { to: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  const key = process.env.SENT_API_KEY;
  const project = process.env.SENT_PROJECT_ID;
  if (!key || !project) return { ok: false, reason: 'SENT_API_KEY or SENT_PROJECT_ID is not set' };
  if (!input.to) return { ok: false, reason: 'no phone number' };

  try {
    const response = await fetch('https://api.sent.dm/v1/messages', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ project_id: project, to: input.to, body: input.text, channel: 'sms' }),
    });
    if (!response.ok) return { ok: false, reason: `the SMS service returned ${response.status}` };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'the SMS service could not be reached' };
  }
}
