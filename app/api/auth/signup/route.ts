import { NextResponse } from 'next/server';
import { createUser, findUserByEmail } from '@/lib/db';
import { createToken, sessionCookie } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.full_name || '').trim();

    if (!email || !email.includes('@')) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (password.length < 6) return NextResponse.json({ error: 'The password must have at least 6 characters.' }, { status: 400 });
    if (!fullName) return NextResponse.json({ error: 'Enter your full name.' }, { status: 400 });
    if (findUserByEmail(email)) return NextResponse.json({ error: 'This email is already registered. Log in instead.' }, { status: 409 });

    const role = body.role === 'agent' ? 'agent' : 'user';
    const user = createUser({ email, full_name: fullName, password, phone: body.phone, role });
    if (!user) return NextResponse.json({ error: 'Could not create the account.' }, { status: 500 });

    const response = NextResponse.json({ user });
    response.cookies.set(sessionCookie(createToken(user.id)));
    return response;
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Sign up failed.' }, { status: 500 });
  }
}
