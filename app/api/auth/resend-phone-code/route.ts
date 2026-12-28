import { NextResponse } from 'next/server';
import { findUserByPhone } from '@/lib/db';
import { sendPhoneCode } from '@/lib/auth';
import { normalizePhone } from '@/lib/utils/phone';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = normalizePhone(String(body.phone || ''));
    if (!phone) return NextResponse.json({ error: 'Enter your mobile number.' }, { status: 400 });

    const user = findUserByPhone(phone);
    // Say nothing about numbers that do not exist or are already checked.
    if (!user || user.phone_verified !== 0) return NextResponse.json({ ok: true, sent: false });

    const { sent } = await sendPhoneCode(phone);
    if (!sent.ok) {
      return NextResponse.json(
        { error: `We could not send a new code by text message. ${sent.reason || ''}`.trim() },
        { status: 502 },
      );
    }
    return NextResponse.json({ ok: true, sent: true });
  } catch {
    return NextResponse.json({ error: 'Could not send a new code.' }, { status: 500 });
  }
}
