/**
 * Email sending for alerts.
 *
 * Three ways to send:
 * 1. Brevo (BREVO_API_KEY). This goes over HTTPS, so it works on the Railway
 *    free plan. The "from" address must be a sender you checked in Brevo.
 *    Set MAIL_FROM to that address (it can be your own Gmail address).
 * 2. Gmail (GMAIL_USER + GMAIL_APP_PASSWORD). Gmail login mail (SMTP) is
 *    blocked on the Railway free plan, so this is for local use only.
 * 3. Resend (RESEND_API_KEY). This needs a checked domain before it can send
 *    to anyone other than the Resend account owner.
 *
 * The first one that is set is used. When none is set, nothing is sent and the
 * caller gets a clear reason. The site keeps working: alerts are still
 * recorded and shown in the dashboard.
 */

const GMAIL_HOST = 'smtp.gmail.com';
const GMAIL_PORT = 465;
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const SEND_TIMEOUT_MS = 15000;

function brevoReady() {
  return Boolean(process.env.BREVO_API_KEY && senderEmail());
}

function gmailReady() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function resendReady() {
  return Boolean(process.env.RESEND_API_KEY);
}

/** The "from" address. MAIL_FROM wins, then the old ALERTS_FROM_EMAIL, then Gmail user. */
function senderEmail() {
  return String(process.env.MAIL_FROM || process.env.ALERTS_FROM_EMAIL || process.env.GMAIL_USER || '').trim();
}

function senderName() {
  return process.env.ALERTS_FROM_NAME || 'Addis Balebet';
}

export function emailConfigured() {
  return brevoReady() || gmailReady() || resendReady();
}

/**
 * Demo addresses use a domain that nobody owns. Sending there makes the mail
 * service bounce the message, and bounces hurt the sender's name. Skip them.
 */
const DEMO_DOMAINS = ['addisbalebet.com', 'example.com', 'example.org', 'example.net', 'test', 'invalid', 'localhost'];

export function isDemoAddress(address: string) {
  const domain = address.split('@')[1]?.toLowerCase().trim();
  if (!domain) return true;
  return DEMO_DOMAINS.includes(domain);
}

/** Send one email and keep a job record for the Operations Center. */
export async function sendEmail(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  const { flagEnabled } = await import('@/lib/ops/settings');
  if (!flagEnabled('outgoing_emails')) {
    return { ok: false, reason: 'Outgoing emails are turned off by the administrator' };
  }
  if (isDemoAddress(input.to)) return { ok: false, reason: `${input.to} is a demo address, so nothing was sent` };
  const { recordEmailJob, finishEmailJob } = await import('@/lib/ops/jobs');
  const jobId = recordEmailJob(input);
  const result = await deliverEmailRaw(input);
  finishEmailJob(jobId, result);
  return result;
}

/** Send one email without adding a new job row. Used by job retry. */
export async function deliverEmailRaw(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  if (isDemoAddress(input.to)) return { ok: false, reason: `${input.to} is a demo address, so nothing was sent` };
  if (brevoReady()) return sendWithBrevo(input);
  if (gmailReady()) return sendWithGmail(input);
  if (resendReady()) return sendWithResend(input);
  return { ok: false, reason: 'no email key is set (BREVO_API_KEY, GMAIL_APP_PASSWORD or RESEND_API_KEY)' };
}

async function sendWithBrevo(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  const key = String(process.env.BREVO_API_KEY);
  try {
    const response = await fetch(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': key, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: senderName(), email: senderEmail() },
        to: [{ email: input.to }],
        subject: input.subject,
        textContent: input.text,
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => '');
      const detail = body.slice(0, 200);
      return { ok: false, reason: `Brevo returned ${response.status}${detail ? `: ${detail}` : ''}` };
    }
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'the mail service could not be reached';
    return { ok: false, reason: `Brevo failed: ${message}` };
  }
}

async function sendWithGmail(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  const user = String(process.env.GMAIL_USER);
  const pass = String(process.env.GMAIL_APP_PASSWORD);
  try {
    const nodemailer = (await import('nodemailer')).default;
    const transport = nodemailer.createTransport({
      host: GMAIL_HOST,
      port: GMAIL_PORT,
      secure: true,
      auth: { user, pass },
      connectionTimeout: SEND_TIMEOUT_MS,
      greetingTimeout: SEND_TIMEOUT_MS,
      socketTimeout: SEND_TIMEOUT_MS,
    });
    await transport.sendMail({
      from: `${senderName()} <${user}>`,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'the mail server refused the message';
    return { ok: false, reason: `Gmail refused the message: ${message}` };
  }
}

async function sendWithResend(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  const key = String(process.env.RESEND_API_KEY);
  const from = process.env.ALERTS_FROM_EMAIL || 'Addis Balebet <onboarding@resend.dev>';
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [input.to], subject: input.subject, text: input.text }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    if (!response.ok) return { ok: false, reason: `the email service returned ${response.status}` };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'the email service could not be reached' };
  }
}
