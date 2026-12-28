import { NextResponse } from 'next/server';
import { findUserByPhone } from '@/lib/db';
import { sendPhoneCode, keepPhoneCode } from '@/lib/auth';
import { normalizePhone } from '@/lib/utils/phone';
import { sendEmail } from '@/lib/email';
import { smsConfigured } from '@/lib/sms';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = normalizePhone(String(body.phone || ''));
    if (!phone) return NextResponse.json({ error: 'Enter your mobile number.' }, { status: 400 });

    const user = findUserByPhone(phone);
    // Say nothing about numbers that do not exist or are already checked.
    if (!user || user.phone_verified !== 0) return NextResponse.json({ ok: true, sent: false });

    const { sent, code } = await sendPhoneCode(phone);
    if (!sent.ok) {
      if (smsConfigured()) {
        return NextResponse.json(
          { error: `We could not send a new code by text message. ${sent.reason || ''}`.trim() },
          { status: 502 },
        );
      }
      // No text message key on this server: send the new code to the email address instead.
      const mailed = await sendEmail({
        to: user.email,
        subject: `Your Addis Balebet code: ${code}`,
        text: [
          `Your Addis Balebet code is ${code}.`,
          '',
          'Enter it on the site to open your account. The code works for 10 minutes.',
        ].join('\n'),
      });
      if (!mailed.ok) {
        return NextResponse.json(
          { error: `We could not send a new code by email. ${mailed.reason || ''}`.trim() },
          { status: 502 },
        );
      }
      keepPhoneCode(phone, code);
      return NextResponse.json({ ok: true, sent: true, delivery: 'email' });
    }
    return NextResponse.json({ ok: true, sent: true, delivery: 'sms' });
  } catch {
    return NextResponse.json({ error: 'Could not send a new code.' }, { status: 500 });
  }
}
