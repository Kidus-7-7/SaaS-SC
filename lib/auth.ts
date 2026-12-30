import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { DATA_DIR, findUserById, findUserByEmail, verifyPassword, saveEmailCode, savePhoneCode } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { sendSms, smsConfigured } from '@/lib/sms';

const COOKIE = 'ab_session';
const SECRET = process.env.AUTH_SECRET || 'addis-balebet-dev-secret-change-me';
const MAX_AGE = 60 * 60 * 24 * 7;

function sign(value: string) {
  return createHmac('sha256', SECRET).update(value).digest('base64url');
}

export function createToken(userId: string) {
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp: Date.now() + MAX_AGE * 1000 })).toString('base64url');
  return `${payload}.${sign(payload)}`;
}

export const EMAIL_CODE_MINUTES = 15;

/** A six digit code that the person must read from their mail. */
export function newEmailCode() {
  return String(randomInt(100000, 1000000));
}

export function hashEmailCode(code: string) {
  const check = createHmac('sha256', SECRET).update(`code:${code.trim()}`).digest();
  return check.toString('hex');
}

function codeMail(code: string) {
  return {
    subject: `Your Addis Balebet code: ${code}`,
    text: [
      `Your Addis Balebet code is ${code}.`,
      '',
      `Enter it on the site to finish your sign up. The code works for ${EMAIL_CODE_MINUTES} minutes.`,
      '',
      'If you did not try to make an account, you can ignore this mail.',
    ].join('\n'),
  };
}

/** Make a new code for this address, mail it, and keep its hash only when the mail went out. */
export async function sendCodeTo(email: string) {
  const code = newEmailCode();
  const mail = codeMail(code);
  const sent = await sendEmail({ to: email, subject: mail.subject, text: mail.text });
  if (sent.ok) saveEmailCode(email, hashEmailCode(code), EMAIL_CODE_MINUTES);
  if (process.env.NODE_ENV !== 'production') console.log(`[signup] code for ${email}: ${code} (sent: ${sent.ok})`);
  return { sent };
}

export const PHONE_CODE_MINUTES = 10;

/**
 * Test only: the codes the server printed, kept in a small file so the test
 * copy can show them on a page. Nothing is kept in production.
 */
const DEV_CODES_FILE = path.join(DATA_DIR, 'dev-phone-codes.json');

function devCodesRead(): Record<string, { code: string; at: number }> {
  try {
    return JSON.parse(fs.readFileSync(DEV_CODES_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function devCodeSave(phone: string, code: string) {
  const all = devCodesRead();
  all[phone] = { code, at: Date.now() };
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DEV_CODES_FILE, JSON.stringify(all));
}

export function devPhoneCodesView() {
  if (process.env.NODE_ENV === 'production') return [];
  return Object.entries(devCodesRead())
    .sort((a, b) => b[1].at - a[1].at)
    .map(([phone, v]) => ({ phone, code: v.code }));
}

/**
 * Make a code for this number, send it by text, and keep its hash only when
 * the text went out. On a developer machine with no SMS key, the code is
 * printed in the server log so the flow can still be tested.
 */
export async function sendPhoneCode(phone: string) {
  const code = newEmailCode();
  let sent: { ok: boolean; reason?: string } = await sendSms({
    to: phone,
    text: `Your Addis Balebet code is ${code}. It works for ${PHONE_CODE_MINUTES} minutes. Do not share it.`,
  });

  if (!sent.ok && process.env.NODE_ENV !== 'production' && !smsConfigured()) {
    sent = { ok: true };
  }

  if (sent.ok) savePhoneCode(phone, hashEmailCode(code), PHONE_CODE_MINUTES);
  if (process.env.NODE_ENV !== 'production') {
    console.log(`[signup] phone code for ${phone}: ${code} (sent: ${sent.ok})`);
    if (sent.ok) devCodeSave(phone, code);
  }
  return { sent, code };
}

/** Keep a code that goes out by email instead of by text message. */
export function keepPhoneCode(phone: string, code: string) {
  savePhoneCode(phone, hashEmailCode(code), PHONE_CODE_MINUTES);
}

export function readToken(token: string): string | null {
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = sign(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof data.exp !== 'number' || data.exp < Date.now()) return null;
    return data.uid as string;
  } catch {
    return null;
  }
}

export type SessionUser = {
  id: string;
  email: string;
  full_name: string;
  role: 'user' | 'agent' | 'rs' | 'admin';
  phone?: string | null;
  agency?: string | null;
  avatar_url?: string | null;
  /** Real Estate (RS) accounts: pending, approved or rejected by an admin. */
  rs_status?: string | null;
};

/**
 * The signed-in user, read once for each page load.
 * The layout and the page both ask for it, so one lookup serves both.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  const uid = readToken(token);
  if (!uid) return null;
  const user = findUserById(uid);
  if (!user) return null;
  return user as SessionUser;
});

/**
 * Only an approved Real Estate (RS) account or an admin may publish an ad,
 * a listing, or book an ad.
 */
export function canPublishAds(user: { role?: string; rs_status?: string | null } | null | undefined) {
  if (user?.role === 'admin') return true;
  return user?.role === 'rs' && user.rs_status === 'approved';
}

export function assertLogin(email: string, password: string) {
  const user = findUserByEmail(email);
  if (!user) return null;
  if (!verifyPassword(user.password_hash, password)) return null;
  return user;
}

export function sessionCookie(token: string) {
  return {
    name: COOKIE,
    value: token,
    httpOnly: true,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: MAX_AGE,
    secure: process.env.NODE_ENV === 'production',
  };
}

export async function clearSession() {
  const store = await cookies();
  store.delete(COOKIE);
}
