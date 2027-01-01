import { NextResponse } from 'next/server';
import { assertLogin, createToken, sessionCookie } from '@/lib/auth';
import { isEmailDomainBanned } from '@/lib/db';
import { logActivity, logServer } from '@/lib/activity';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const user = assertLogin(String(body.email || ''), String(body.password || ''));
    if (!user) return NextResponse.json({ error: 'Wrong email or password.' }, { status: 401 });
    if (isEmailDomainBanned(String(user.email))) {
      logServer({ level: 'warn', action: 'login_blocked', summary: 'Blocked login from a banned email domain', detail: `Email: ${user.email}` });
      return NextResponse.json({ error: 'This email domain is blocked. Contact support@addisbalebet.com if you think this is a mistake.' }, { status: 403 });
    }
    if (user.phone_verified === 0) {
      return NextResponse.json(
        {
          error: 'Confirm your phone first. Enter the code from your text message.',
          verification_required: true,
          via: 'phone',
          phone: user.phone,
          email: user.email,
        },
        { status: 403 }
      );
    }
    if (user.email_verified === 0) {
      return NextResponse.json(
        { error: 'Confirm your email first. We sent you a code.', verification_required: true, via: 'email', delivery: 'email', email: user.email },
        { status: 403 }
      );
    }

    const { password_hash, ...safe } = user;
    logActivity(user, { action: 'login', entity: 'session', summary: 'Logged in' });
    const response = NextResponse.json({ user: safe });
    response.cookies.set(sessionCookie(createToken(user.id)));
    return response;
  } catch {
    return NextResponse.json({ error: 'Login failed.' }, { status: 500 });
  }
}
