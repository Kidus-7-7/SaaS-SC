import { findUserById } from '@/lib/db';
import { createNotification } from '@/lib/db';
import { emailConfigured, sendEmail } from '@/lib/email';
import { smsConfigured, sendSms } from '@/lib/sms';

export type NoticeResult = { email: boolean; sms: boolean };

/**
 * Send one notice to a user through every channel that is ready.
 * The notice is always recorded in the database, even when no channel is
 * configured, so the dashboard can show it.
 */
export async function notifyUser(
  userId: string,
  input: { kind: string; subject: string; text: string }
): Promise<NoticeResult> {
  const user = findUserById(userId);
  if (!user) return { email: false, sms: false };

  const id = createNotification({ userId, kind: input.kind, subject: input.subject, body: input.text });

  let email = false;
  if (emailConfigured() && user.email) {
    const result = await sendEmail({ to: String(user.email), subject: input.subject, text: input.text });
    email = result.ok;
  }
  let sms = false;
  if (smsConfigured() && user.phone) {
    const result = await sendSms({ to: String(user.phone), text: `${input.subject}\n${input.text}`.slice(0, 320) });
    sms = result.ok;
  }

  return { email, sms };
}

/**
 * Send the same notice to several users. Errors on one user do not stop the
 * others.
 */
export async function notifyUsers(
  userIds: string[],
  input: { kind: string; subject: string; text: string }
): Promise<void> {
  const unique = Array.from(new Set(userIds.filter(Boolean)));
  for (const id of unique) {
    try {
      await notifyUser(id, input);
    } catch {
      // Keep going: a failed notice must not break the main action.
    }
  }
}
