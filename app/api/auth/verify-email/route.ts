import { NextResponse } from 'next/server';
import { bumpEmailCodeAttempts, clearEmailCode, findUserById, findUserByEmail, markEmailVerified, readEmailCode } from '@/lib/db';
import { createToken, hashEmailCode, sessionCookie } from '@/lib/auth';

const MAX_TRIES = 5;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();

    if (!email || !code) return NextResponse.json({ error: 'Enter the code from your email.' }, { status: 400 });

    const user = findUserByEmail(email);
    if (!user) return NextResponse.json({ error: 'No account uses this email.' }, { status: 404 });

    const row = readEmailCode(email);
    if (!row) return NextResponse.json({ error: 'This code is not active. Ask for a new code.' }, { status: 400 });
    if (Number(row.attempts) >= MAX_TRIES) {
      return NextResponse.json({ error: 'Too many wrong tries. Ask for a new code.' }, { status: 429 });
    }
    if (!Number(row.still_valid)) {
      clearEmailCode(email);
      return NextResponse.json({ error: 'This code has expired. Ask for a new code.' }, { status: 400 });
    }
    if (hashEmailCode(code) !== String(row.code_hash)) {
      bumpEmailCodeAttempts(email);
      return NextResponse.json({ error: 'The code is not correct.' }, { status: 400 });
    }

    markEmailVerified(user.id);
    clearEmailCode(email);

    const safe = findUserById(user.id);
    const response = NextResponse.json({ user: safe });
    response.cookies.set(sessionCookie(createToken(user.id)));
    return response;
  } catch {
    return NextResponse.json({ error: 'Could not check the code.' }, { status: 500 });
  }
}
