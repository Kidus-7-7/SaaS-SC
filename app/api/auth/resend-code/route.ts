import { NextResponse } from 'next/server';
import { findUserByEmail, isEmailDomainBanned } from '@/lib/db';
import { sendCodeTo } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return NextResponse.json({ error: 'Enter your email.' }, { status: 400 });
    if (isEmailDomainBanned(email)) return NextResponse.json({ error: 'This email domain is blocked.' }, { status: 403 });

    const user = findUserByEmail(email);
    // Say nothing about accounts that do not exist or are already verified.
    if (!user || user.email_verified !== 0) return NextResponse.json({ ok: true, sent: false });

    const { sent } = await sendCodeTo(email);
    if (!sent.ok) {
      return NextResponse.json({ error: `We could not send a code to this email. ${sent.reason || ''}`.trim() }, { status: 502 });
    }
    return NextResponse.json({ ok: true, sent: true });
  } catch {
    return NextResponse.json({ error: 'Could not send a new code.' }, { status: 500 });
  }
}
