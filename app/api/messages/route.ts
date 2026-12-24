import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { addMessage, canAccessInquiry } from '@/lib/db';

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to reply.' }, { status: 401 });

  const body = await request.json();
  const inquiryId = String(body.inquiry_id || '');
  const text = String(body.body || '').trim();
  if (!text) return NextResponse.json({ error: 'Write a message first.' }, { status: 400 });
  if (!canAccessInquiry(inquiryId, user.id)) {
    return NextResponse.json({ error: 'You cannot reply to this conversation.' }, { status: 403 });
  }
  addMessage(inquiryId, user.id, text);
  return NextResponse.json({ ok: true });
}
