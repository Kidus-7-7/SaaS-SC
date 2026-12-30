import { NextResponse } from 'next/server';
import {
  bumpPhoneCodeAttempts, clearPhoneCode, findUserById, findUserByPhone, markPhoneVerified, readPhoneCode,
} from '@/lib/db';
import { createToken, hashEmailCode, sessionCookie } from '@/lib/auth';
import { normalizePhone } from '@/lib/utils/phone';
import { logActivityFor } from '@/lib/activity';

const MAX_TRIES = 5;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const phone = normalizePhone(String(body.phone || ''));
    const code = String(body.code || '').trim();

    if (!phone || !code) {
      return NextResponse.json({ error: 'Enter the code from your text message.' }, { status: 400 });
    }

    const user = findUserByPhone(phone);
    if (!user) return NextResponse.json({ error: 'No account uses this number.' }, { status: 404 });
    if (user.phone_verified !== 0) {
      return NextResponse.json({ error: 'This number is already checked. Log in instead.' }, { status: 400 });
    }

    const row = readPhoneCode(phone);
    if (!row) return NextResponse.json({ error: 'This code is not active. Ask for a new code.' }, { status: 400 });
    if (Number(row.attempts) >= MAX_TRIES) {
      return NextResponse.json({ error: 'Too many wrong tries. Ask for a new code.' }, { status: 429 });
    }
    if (!Number(row.still_valid)) {
      clearPhoneCode(phone);
      return NextResponse.json({ error: 'This code has expired. Ask for a new code.' }, { status: 400 });
    }
    if (hashEmailCode(code) !== String(row.code_hash)) {
      bumpPhoneCodeAttempts(phone);
      return NextResponse.json({ error: 'The code is not correct.' }, { status: 400 });
    }

    markPhoneVerified(user.id);
    clearPhoneCode(phone);
    logActivityFor(user.id, {
      action: 'update',
      entity: user.role === 'rs' ? 'rs_account' : 'user',
      entityId: user.id,
      summary: `${user.agency || user.full_name} confirmed the code and opened the account`,
    });

    const safe = findUserById(user.id);
    const response = NextResponse.json({ user: safe });
    response.cookies.set(sessionCookie(createToken(user.id)));
    return response;
  } catch {
    return NextResponse.json({ error: 'Could not check the code.' }, { status: 500 });
  }
}
