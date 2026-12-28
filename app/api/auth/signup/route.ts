import { NextResponse } from 'next/server';
import { createUser, findUserByEmail, deleteUser } from '@/lib/db';
import { sendCodeTo } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.full_name || '').trim();

    if (!email || !email.includes('@')) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ error: 'The password must have at least 6 characters.' }, { status: 400 });
    if (!fullName) return NextResponse.json({ error: 'Enter your full name.' }, { status: 400 });

    const existing = findUserByEmail(email);
    if (existing && existing.email_verified !== 0) {
      return NextResponse.json({ error: 'This email is already registered. Log in instead.' }, { status: 409 });
    }

    if (existing) {
      // Someone started this sign up and stopped. Send a fresh code.
      const { sent } = await sendCodeTo(email);
      if (!sent.ok) {
        return NextResponse.json({ error: `We could not send a code to this email. ${sent.reason || ''}`.trim() }, { status: 502 });
      }
      return NextResponse.json({ verification_required: true, email });
    }

    const role = body.role === 'agent' ? 'agent' : 'user';
    const user = createUser({ email, full_name: fullName, password, phone: body.phone, role, email_verified: false });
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
