import { NextResponse } from 'next/server';
import { findUserByEmail, findUserByPhone, saveEmailCode } from '@/lib/db';
import { EMAIL_CODE_MINUTES, hashEmailCode, identifyContact, keepPhoneCode, newEmailCode, sendPhoneCode } from '@/lib/auth';
import { sendEmail } from '@/lib/email';
import { smsConfigured } from '@/lib/sms';
import { logActivity, logServer } from '@/lib/activity';

/**
 * Send a six digit code so a person who forgot their password can make a new one.
 * A phone number gets a text message. If the server cannot send text messages,
 * the code goes to the email address on the account. An email address gets a mail.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const id = identifyContact(body.identifier ?? body.phone ?? body.email);
    if (!id.ok) return NextResponse.json({ error: id.error }, { status: 400 });

    if (id.kind === 'phone') {
      const phone = id.value;
      const user = findUserByPhone(phone);
      if (!user) return NextResponse.json({ error: 'No account uses this number.' }, { status: 404 });

      const { sent, code } = await sendPhoneCode(phone);
      if (!sent.ok && smsConfigured()) {
        return NextResponse.json(
          { error: `We could not send a code by text message. ${sent.reason || ''}`.trim() },
          { status: 502 },
        );
      }

      let delivery: 'sms' | 'email' = 'sms';
      let contact = phone;
      if (!sent.ok) {
        // No text message key on this server: send the same code to the account email.
        const mailed = await sendEmail({
          to: user.email,
          subject: `Your Addis Balebet code: ${code}`,
          text: [
            `Your Addis Balebet code is ${code}.`,
            '',
            'Enter it on the site to make a new password. The code works for 10 minutes.',
            '',
            'If you did not ask for this, you can ignore this mail.',
          ].join('\n'),
        });
        if (!mailed.ok) {
          logServer({ level: 'error', action: 'email', summary: 'Could not send the password reset code by email', detail: mailed.reason || null });
          return NextResponse.json(
            { error: `We could not send a code by email. ${mailed.reason || ''}`.trim() },
            { status: 502 },
          );
        }
        keepPhoneCode(phone, code);
        delivery = 'email';
        contact = String(user.email);
      }

      logActivity(user, {
        action: 'create',
        entity: 'password_reset',
        entityId: user.id,
        summary: `${user.agency || user.full_name} asked for a password reset code`,
        detail: `Code sent by ${delivery}.`,
      });
      return NextResponse.json({ ok: true, identifier: phone, via: 'phone', delivery, contact });
    }

    const email = id.value;
    const user = findUserByEmail(email);
    if (!user) return NextResponse.json({ error: 'No account uses this email.' }, { status: 404 });

    const code = newEmailCode();
    const mailed = await sendEmail({
      to: email,
      subject: `Your Addis Balebet code: ${code}`,
      text: [
        `Your Addis Balebet password reset code is ${code}.`,
        '',
        `Enter it on the site to make a new password. The code works for ${EMAIL_CODE_MINUTES} minutes.`,
        '',
        'If you did not ask for this, you can ignore this mail.',
      ].join('\n'),
    });
    if (!mailed.ok) {
      logServer({ level: 'error', action: 'email', summary: 'Could not send the password reset code by email', detail: mailed.reason || null });
      return NextResponse.json(
        { error: `We could not send a code by email. ${mailed.reason || ''}`.trim() },
        { status: 502 },
      );
    }
    saveEmailCode(email, hashEmailCode(code), EMAIL_CODE_MINUTES);

    logActivity(user, {
      action: 'create',
      entity: 'password_reset',
      entityId: user.id,
      summary: `${user.agency || user.full_name} asked for a password reset code`,
      detail: 'Code sent by email.',
    });
    return NextResponse.json({ ok: true, identifier: email, via: 'email', delivery: 'email', contact: email });
  } catch {
    return NextResponse.json({ error: 'Could not send a code. Try again.' }, { status: 500 });
  }
}
