import { NextResponse } from 'next/server';
import { clearSession, getSessionUser } from '@/lib/auth';
import { logActivity } from '@/lib/activity';

export async function POST() {
  const user = await getSessionUser();
  if (user) logActivity(user, { action: 'logout', entity: 'session', summary: 'Logged out' });
  await clearSession();
  return NextResponse.json({ ok: true });
}
