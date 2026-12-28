import { NextResponse } from 'next/server';
import { createUser, findUserByEmail, findUserByPhone, deleteUser, updateUserPhone } from '@/lib/db';
import { sendPhoneCode, keepPhoneCode } from '@/lib/auth';
import { normalizePhone } from '@/lib/utils/phone';
import { sendEmail } from '@/lib/email';
import { smsConfigured } from '@/lib/sms';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.full_name || '').trim();

    if (!email || !email.includes('@')) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ error: 'The password must have at least 6 characters.' }, { status: 400 });
    if (!fullName) return NextResponse.json({ error: 'Enter your full name.' }, { status: 400 });

    const phoneInput = String(body.phone || '').trim();
    if (!phoneInput) return NextResponse.json({ error: 'Enter your mobile number.' }, { status: 400 });
    const phone = normalizePhone(phoneInput);
    if (!phone) {
      return NextResponse.json(
        { error: 'Enter an Ethiopian mobile number, for example 0911 234 567 or +251911234567.' },
        { status: 400 },
      );
    }

    const existing = findUserByEmail(email);
    const alreadyOpen = existing && existing.email_verified !== 0 && existing.phone_verified !== 0;
    if (alreadyOpen) {
      return NextResponse.json({ error: 'This email is already registered. Log in instead.' }, { status: 409 });
    }

    // One account for each phone number, so the same person cannot make many.
    const phoneOwner = findUserByPhone(phone);
    if (phoneOwner && phoneOwner.id !== existing?.id) {
      return NextResponse.json({ error: 'This phone number is already used by another account.' }, { status: 409 });
    }

    // A sign up that stopped before the code was entered starts again here.
    let userId = existing?.id ?? '';
    if (existing) {
      updateUserPhone(existing.id, phone);
    } else {
      const role = body.role === 'agent' ? 'agent' : 'user';
      const user = createUser({
        email,
        full_name: fullName,
        password,
        phone,
        role,
        email_verified: false,
        phone_verified: false,
      });
      if (!user) return NextResponse.json({ error: 'Could not create the account.' }, { status: 500 });
      userId = user.id;
    }

    // The code goes by text message. Without it the account stays closed.
    const { sent, code } = await sendPhoneCode(phone);
    const mail = {
      to: email,
      subject: `Your Addis Balebet code: ${code}`,
      text: [
        `Your Addis Balebet code is ${code}.`,
        '',
        `Enter it on the site to open your account. The code works for 10 minutes.`,
        '',
        'If you did not try to make an account, you can ignore this mail.',
      ].join('\n'),
    };
    let delivery: 'sms' | 'email' = 'sms';

    if (!sent.ok) {
      if (smsConfigured()) {
        if (!existing) deleteUser(userId);
        return NextResponse.json(
          { error: `We could not send a code by text message. ${sent.reason || ''}`.trim() },
          { status: 502 },
        );
      }
      // No text message key on this server: send the same code to the email address.
      const mailed = await sendEmail(mail);
      if (!mailed.ok) {
        if (!existing) deleteUser(userId);
        return NextResponse.json(
          { error: `We could not send a code by email. ${mailed.reason || ''}`.trim() },
          { status: 502 },
        );
      }
      keepPhoneCode(phone, code);
      delivery = 'email';
    } else {
      // The same code also goes to the email address, so both contacts are checked in one step.
      await sendEmail(mail).catch(() => null);
    }

    return NextResponse.json({ verification_required: true, via: 'phone', delivery, phone, email });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Sign up failed.' }, { status: 500 });
  }
}
