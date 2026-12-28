/**
 * Text messages for the phone check.
 *
 * Sent (sent.dm) sends the message over HTTPS, so it works on the Railway free
 * plan. SENT_API_KEY and SENT_PROJECT_ID turn it on. When they are not set,
 * nothing is sent and the caller gets a clear reason.
 *
 * Every number must be in the +2519xxxxxxxx form. normalizePhone does that.
 */

const SENT_URL = 'https://api.sent.dm/v1/messages';
const SEND_TIMEOUT_MS = 15000;

export function smsConfigured() {
  return Boolean(process.env.SENT_API_KEY && process.env.SENT_PROJECT_ID);
}

export async function sendSms(input: { to: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  if (!smsConfigured()) {
    return { ok: false, reason: 'no text message key is set (SENT_API_KEY and SENT_PROJECT_ID)' };
  }

  try {
    const response = await fetch(SENT_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.SENT_API_KEY}`,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        projectId: process.env.SENT_PROJECT_ID,
        to: input.to,
        body: input.text,
        channel: 'sms',
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 200);
      return { ok: false, reason: `the text message service returned ${response.status}${detail ? `: ${detail}` : ''}` };
    }
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'the text message service could not be reached';
    return { ok: false, reason: `the text message service failed: ${message}` };
  }
}
