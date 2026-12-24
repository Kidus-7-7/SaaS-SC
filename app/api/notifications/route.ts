import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { listNotifications } from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  return NextResponse.json(listNotifications(user.id, 30));
}
