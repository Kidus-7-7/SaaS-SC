import { NextResponse } from 'next/server';
import {
  bumpEmailCodeAttempts, bumpPhoneCodeAttempts, clearEmailCode, clearPhoneCode,
  findUserByEmail, findUserById, findUserByPhone, readEmailCode, readPhoneCode, updateUserPassword,
} from '@/lib/db';
import { createToken, hashEmailCode, identifyContact, sessionCookie } from '@/lib/auth';
import { logActivity } from '@/lib/activity';

const MAX_TRIES = 5;

/** Check the code that was sent, then save the new password and log the account in. */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const id = identifyContact(body.identifier ?? body.phone ?? body.email);
    if (!id.ok) return NextResponse.json({ error: id.error }, { status: 400 });

    const code = String(body.code || '').trim();
    const password = String(body.password || '');
    if (!code) return NextResponse.json({ error: 'Enter the code from your text message or email.' }, { status: 400 });
    if (password.length < 6) {
      return NextResponse.json({ error: 'The password must have at least 6 characters.' }, { status: 400 });
    }

    const kind = id.kind;
    const value = id.value;
    const user = kind === 'email' ? findUserByEmail(value) : findUserByPhone(value);
    if (!user) {
      return NextResponse.json(
        { error: kind === 'email' ? 'No account uses this email.' : 'No account uses this number.' },
        { status: 404 },
      );
    }

    const row = kind === 'email' ? readEmailCode(value) : readPhoneCode(value);
    const bump = () => (kind === 'email' ? bumpEmailCodeAttempts(value) : bumpPhoneCodeAttempts(value));
    const clear = () => (kind === 'email' ? clearEmailCode(value) : clearPhoneCode(value));

    if (!row) return NextResponse.json({ error: 'This code is not active. Ask for a new code.' }, { status: 400 });
    if (Number(row.attempts) >= MAX_TRIES) {
      return NextResponse.json({ error: 'Too many wrong tries. Ask for a new code.' }, { status: 429 });
    }
    if (!Number(row.still_valid)) {
      clear();
      return NextResponse.json({ error: 'This code has expired. Ask for a new code.' }, { status: 400 });
    }
    if (hashEmailCode(code) !== String(row.code_hash)) {
      bump();
      return NextResponse.json({ error: 'The code is not correct.' }, { status: 400 });
    }

    updateUserPassword(user.id, password);
    clear();
    logActivity(user, {
      action: 'update',
      entity: user.role === 'rs' ? 'rs_account' : 'user',
      entityId: user.id,
      summary: `${user.agency || user.full_name} made a new password with a code`,
    });

    const safe = findUserById(user.id);
    const response = NextResponse.json({ user: safe });
    response.cookies.set(sessionCookie(createToken(user.id)));
    return response;
  } catch {
    return NextResponse.json({ error: 'Could not change the password. Try again.' }, { status: 500 });
  }
}
