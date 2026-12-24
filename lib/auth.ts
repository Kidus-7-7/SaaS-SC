import { createHmac, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { findUserById, findUserByEmail, verifyPassword } from '@/lib/db';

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
  role: 'user' | 'agent' | 'admin';
  phone?: string | null;
  agency?: string | null;
  avatar_url?: string | null;
};

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (!token) return null;
  const uid = readToken(token);
  if (!uid) return null;
  const user = findUserById(uid);
  if (!user) return null;
  return user as SessionUser;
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
