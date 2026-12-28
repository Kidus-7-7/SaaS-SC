import { NextResponse } from 'next/server';
import { createUser, findUserByEmail, findUserByPhone, deleteUser, updateUserPhone } from '@/lib/db';
import { sendCodeTo } from '@/lib/auth';
import { normalizePhone } from '@/lib/utils/phone';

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
    if (existing && existing.email_verified !== 0) {
      return NextResponse.json({ error: 'This email is already registered. Log in instead.' }, { status: 409 });
    }

    // One account for each phone number, so the same person cannot make many.
    const phoneOwner = findUserByPhone(phone);
    if (phoneOwner && phoneOwner.id !== existing?.id) {
      return NextResponse.json({ error: 'This phone number is already used by another account.' }, { status: 409 });
    }

    if (existing) {
      // Someone started this sign up and stopped. Send a fresh code.
      updateUserPhone(existing.id, phone);
      const { sent } = await sendCodeTo(email);
      if (!sent.ok) {
        return NextResponse.json({ error: `We could not send a code to this email. ${sent.reason || ''}`.trim() }, { status: 502 });
      }
      return NextResponse.json({ verification_required: true, email });
    }

    const role = body.role === 'agent' ? 'agent' : 'user';
    const user = createUser({ email, full_name: fullName, password, phone, role, email_verified: false });
    if (!user) return NextResponse.json({ error: 'Could not create the account.' }, { status: 500 });

    const { sent } = await sendCodeTo(email);
    if (!sent.ok) {
      // The mail did not leave, so the address is not proven. Remove the account.
      deleteUser(user.id);
      return NextResponse.json({ error: `We could not send a code to this email. ${sent.reason || ''}`.trim() }, { status: 502 });
    }

    return NextResponse.json({ verification_required: true, email });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Sign up failed.' }, { status: 500 });
  }
}
