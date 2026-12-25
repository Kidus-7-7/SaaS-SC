/**
 * Email sending for alerts.
 *
 * Two ways to send:
 * 1. Gmail (GMAIL_USER + GMAIL_APP_PASSWORD). This sends from your own Gmail
 *    address to any recipient and needs no domain or DNS records.
 * 2. Resend (RESEND_API_KEY). This needs a checked domain before it can send
 *    to anyone other than the Resend account owner.
 *
 * Gmail wins when both are set. When neither is set, nothing is sent and the
 * caller gets a clear reason. The site keeps working: alerts are still
 * recorded and shown in the dashboard.
 */

const GMAIL_HOST = 'smtp.gmail.com';
const GMAIL_PORT = 465;

function gmailReady() {
  return Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD);
}

function resendReady() {
  return Boolean(process.env.RESEND_API_KEY);
}

export function emailConfigured() {
  return gmailReady() || resendReady();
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

export async function sendEmail(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  if (isDemoAddress(input.to)) return { ok: false, reason: `${input.to} is a demo address, so nothing was sent` };
  if (gmailReady()) return sendWithGmail(input);
  if (resendReady()) return sendWithResend(input);
  return { ok: false, reason: 'no email key is set (GMAIL_APP_PASSWORD or RESEND_API_KEY)' };
}

async function sendWithGmail(input: { to: string; subject: string; text: string }): Promise<{ ok: boolean; reason?: string }> {
  const user = String(process.env.GMAIL_USER);
  const pass = String(process.env.GMAIL_APP_PASSWORD);
  const name = process.env.ALERTS_FROM_NAME || 'Addis Balebet';
  try {
    const nodemailer = (await import('nodemailer')).default;
    const transport = nodemailer.createTransport({
      host: GMAIL_HOST,
      port: GMAIL_PORT,
      secure: true,
      auth: { user, pass },
    });
    await transport.sendMail({
      from: `${name} <${user}>`,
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
    });
    if (!response.ok) return { ok: false, reason: `the email service returned ${response.status}` };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'the email service could not be reached' };
  }
}
