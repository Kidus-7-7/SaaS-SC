import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { createUser, findUserByEmail, findUserById, isEmailDomainBanned } from '@/lib/db';
import { createToken, sessionCookie } from '@/lib/auth';
import { logActivityFor, logServer } from '@/lib/activity';
import { maintenanceForRequest } from '@/lib/ops/settings';

function googleClientId() {
  return process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
}

export async function POST(request: Request) {
  try {
    const maintenance = maintenanceForRequest(request);
    if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });

    const body = await request.json().catch(() => ({}));
    const credential = String(body?.credential || '').trim();
    if (!credential) {
      return NextResponse.json({ error: 'Missing Google sign-in code.' }, { status: 400 });
    }

    const clientId = googleClientId();
    if (!clientId) {
      return NextResponse.json({ error: 'Google sign-in is not set up on this server.' }, { status: 503 });
    }

    // Ask Google to check the sign-in code for us.
    const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`;
    const res = await fetch(verifyUrl);
    if (!res.ok) {
      return NextResponse.json({ error: 'Google sign-in failed. Try again.' }, { status: 401 });
    }
    const payload = (await res.json()) as Record<string, any>;

    const aud = String(payload.aud || '');
    const iss = String(payload.iss || '');
    const exp = Number(payload.exp || 0);
    const email = String(payload.email || '').trim().toLowerCase();
    const emailVerified = payload.email_verified === true || payload.email_verified === 'true';
    const name = String(payload.name || '').trim();
    const picture = String(payload.picture || '').trim();
    const sub = String(payload.sub || '').trim();

    if (!sub || !email) {
      return NextResponse.json({ error: 'Google did not send an email address.' }, { status: 401 });
    }
    if (aud !== clientId) {
      return NextResponse.json({ error: 'Google sign-in failed. Try again.' }, { status: 401 });
    }
    if (iss !== 'accounts.google.com' && iss !== 'https://accounts.google.com') {
      return NextResponse.json({ error: 'Google sign-in failed. Try again.' }, { status: 401 });
    }
    if (!Number.isFinite(exp) || exp * 1000 < Date.now()) {
      return NextResponse.json({ error: 'The Google sign-in code expired. Try again.' }, { status: 401 });
    }
    if (!emailVerified) {
      return NextResponse.json({ error: 'Your Google email is not verified.' }, { status: 401 });
    }
    if (isEmailDomainBanned(email)) {
      logServer({ level: 'warn', action: 'login_blocked', summary: 'Blocked Google login from a banned email domain', detail: `Email: ${email}` });
      return NextResponse.json({ error: 'This email domain is blocked. Contact support@addisbalebet.com if you think this is a mistake.' }, { status: 403 });
    }

    let user = findUserByEmail(email);
    if (user) {
      // Google proved the email, so it is now checked.
      try {
        const db = (await import('@/lib/db')).getDb();
        db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(user.id);
        if (!user.phone) {
          db.prepare('UPDATE users SET phone_verified = 1 WHERE id = ?').run(user.id);
        }
        if (picture && !user.avatar_url) {
          db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(picture, user.id);
        }
      } catch {}
    } else {
      // New account from Google. It is a buyer account with both contacts checked.
      const randomPassword = randomBytes(32).toString('hex');
      const created = createUser({
        email,
        full_name: name || email.split('@')[0],
        password: randomPassword,
        role: 'user',
        email_verified: true,
        phone_verified: true,
        avatar_url: picture || undefined,
      });
      if (!created) {
        return NextResponse.json({ error: 'Could not create the account.' }, { status: 500 });
      }
      user = findUserByEmail(email);
      logActivityFor(String(created.id), {
        action: 'create',
        entity: 'user',
        entityId: String(created.id),
        summary: `New account from Google sign-in: ${name || email}`,
      });
    }

    if (!user) {
      return NextResponse.json({ error: 'Could not open the account.' }, { status: 500 });
    }

    // If the account still has an unchecked phone number, ask for it.
    if (user.phone && Number(user.phone_verified) === 0) {
      return NextResponse.json(
        {
          error: 'Confirm your phone first. Enter the code from your text message.',
          verification_required: true,
          via: 'phone',
          phone: user.phone,
          email: user.email,
        },
        { status: 403 },
      );
    }

    const safe = findUserById(String(user.id));
    logActivityFor(String(user.id), { action: 'login', entity: 'session', summary: 'Logged in with Google' });
    const response = NextResponse.json({ user: safe });
    response.cookies.set(sessionCookie(createToken(String(user.id))));
    return response;
  } catch (error) {
    logServer({ level: 'error', action: 'google_login', summary: 'Google login failed', detail: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ error: 'Google sign-in failed. Try again.' }, { status: 500 });
  }
}
