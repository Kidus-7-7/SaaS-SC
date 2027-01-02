import { NextResponse } from 'next/server';
import { createUser, findUserByEmail, findUserByPhone, deleteUser, updateUserFields, isEmailDomainBanned } from '@/lib/db';
import { sendPhoneCode, keepPhoneCode } from '@/lib/auth';
import { normalizePhone } from '@/lib/utils/phone';
import { sendEmail } from '@/lib/email';
import { smsConfigured } from '@/lib/sms';
import { saveUpload } from '@/lib/uploads';
import { normalizeWebsite } from '@/lib/utils/website';
import { logActivityFor, logServer } from '@/lib/activity';
import { maintenanceForRequest, flagEnabled } from '@/lib/ops/settings';

const CERT_EXTS = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
const MAX_CERT_BYTES = 6 * 1024 * 1024;
const PHOTO_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

function count(value: unknown, label: string) {
  const text = String(value ?? '').trim();
  if (text === '') return { ok: false as const, error: `Enter the number of ${label}.` };
  const n = Number(text);
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    return { ok: false as const, error: `The number of ${label} must be a whole number, 0 or more.` };
  }
  return { ok: true as const, value: n };
}

export async function POST(request: Request) {
  try {
    const maintenance = maintenanceForRequest(request);
    if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });
    const type = request.headers.get('content-type') || '';
    const isForm = type.includes('multipart/form-data');
    const form = isForm ? await request.formData() : null;
    const body: Record<string, any> = isForm ? {} : await request.json();
    const field = (key: string) => {
      if (form) {
        const value = form.get(key);
        return value instanceof File ? '' : String(value ?? '');
      }
      return String(body[key] ?? '');
    };

    const email = field('email').trim().toLowerCase();
    const password = field('password');
    const fullName = field('full_name').trim();

    if (!email || !email.includes('@')) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    if (isEmailDomainBanned(email)) return NextResponse.json({ error: 'Sign up is not allowed for this email domain.' }, { status: 403 });
    if (password.length < 6) return NextResponse.json({ error: 'The password must have at least 6 characters.' }, { status: 400 });
    if (!fullName) return NextResponse.json({ error: 'Enter your full name.' }, { status: 400 });

    const phoneInput = field('phone').trim();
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

    // An agent must upload a profile photo for the public agent profile.
    const wantsAgent = field('role') === 'agent';
    let avatarUrl: string | undefined;
    if (wantsAgent) {
      let photoUrl = existing?.role === 'agent' ? existing?.avatar_url ?? undefined : undefined;
      if (form) {
        const photo = form.get('photo');
        if (photo instanceof File && photo.size > 0) {
          if (photo.size > MAX_PHOTO_BYTES) {
            return NextResponse.json({ error: 'The profile photo is too big. Keep it under 4 MB.' }, { status: 400 });
          }
          const saved = await saveUpload(photo, PHOTO_EXTS);
          if (!saved) {
            return NextResponse.json({ error: 'The profile photo must be a JPG, PNG or WebP file.' }, { status: 400 });
          }
          photoUrl = saved.url;
        }
      }
      if (!photoUrl) {
        return NextResponse.json({ error: 'Upload your profile photo.' }, { status: 400 });
      }
      avatarUrl = photoUrl;
    }

    // A Real Estate (RS) account must give its papers and its company figures.
    const wantsRs = field('role') === 'rs';
    if (wantsRs && !flagEnabled('rs_signup')) {
      return NextResponse.json({ error: 'New Real Estate (RS) account registration is paused by the administrator. Please try again later.' }, { status: 403 });
    }
    let rs: {
      agency: string; bio: string; license_number: string; certificate_no: string;
      certificate_issuer: string; certificate_url?: string; website: string | null;
      logo_url?: string; cover_url?: string;
      total_sites: number; active_sites: number; completed_sales: number; developing_sites: number;
    } | null = null;

    if (wantsRs) {
      const agency = field('agency').trim();
      const bio = field('bio').trim();
      const license = field('license_number').trim();
      const certNo = field('certificate_no').trim();
      const issuer = field('certificate_issuer').trim();
      const missing: string[] = [];
      if (!agency) missing.push('company name');
      if (bio.length < 20) missing.push('company background (at least 20 characters)');
      if (!license) missing.push('license number');
      if (!certNo) missing.push('certificate number');
      if (!issuer) missing.push('who issued the certificate');
      if (missing.length) {
        return NextResponse.json({ error: `Please fill in: ${missing.join(', ')}.` }, { status: 400 });
      }

      // The company website is optional, but a wrong address is refused.
      const website = normalizeWebsite(field('website'));
      if (!website.ok) {
        return NextResponse.json(
          { error: 'Enter a full website address, for example https://www.yourcompany.com, or leave it empty.' },
          { status: 400 },
        );
      }

      const total = count(field('total_sites'), 'total sites');
      const active = count(field('active_sites'), 'sites with active ads');
      const sales = count(field('completed_sales'), 'satisfied homeowners or completed sales');
      const developing = count(field('developing_sites'), 'sites under development');
      for (const item of [total, active, sales, developing]) {
        if (!item.ok) return NextResponse.json({ error: item.error }, { status: 400 });
      }

      // The eligibility certificate: a scan or photo of the license paper.
      let certificateUrl: string | undefined = existing?.certificate_url ?? undefined;
      if (form) {
        const cert = form.get('certificate');
        if (cert instanceof File && cert.size > 0) {
          if (cert.size > MAX_CERT_BYTES) {
            return NextResponse.json({ error: 'The certificate file is too big. Keep it under 6 MB.' }, { status: 400 });
          }
          const saved = await saveUpload(cert, CERT_EXTS);
          if (!saved) {
            return NextResponse.json({ error: 'The certificate must be a JPG, PNG, WebP or PDF file.' }, { status: 400 });
          }
          certificateUrl = saved.url;
        }
      }
      if (!certificateUrl) {
        return NextResponse.json(
          { error: 'Attach your eligibility certificate (license paper) as a JPG, PNG, WebP or PDF file.' },
          { status: 400 },
        );
      }

      // The company logo and cover photo show on the public RS profile.
      const image = async (key: 'logo' | 'cover', label: string, current?: string) => {
        if (!form) return { ok: true as const, url: current };
        const file = form.get(key);
        if (!(file instanceof File) || file.size === 0) {
          return current
            ? { ok: true as const, url: current }
            : { ok: false as const, error: `Upload your company ${label}.` };
        }
        if (file.size > MAX_PHOTO_BYTES) {
          return { ok: false as const, error: `The company ${label} is too big. Keep it under 4 MB.` };
        }
        const saved = await saveUpload(file, PHOTO_EXTS);
        if (!saved) {
          return { ok: false as const, error: `The company ${label} must be a JPG, PNG or WebP file.` };
        }
        return { ok: true as const, url: saved.url };
      };
      const logoImage = await image('logo', 'logo', existing?.logo_url ?? undefined);
      if (!logoImage.ok) return NextResponse.json({ error: logoImage.error }, { status: 400 });
      const coverImage = await image('cover', 'cover photo', existing?.cover_url ?? undefined);
      if (!coverImage.ok) return NextResponse.json({ error: coverImage.error }, { status: 400 });

      rs = {
        agency, bio, license_number: license, certificate_no: certNo, certificate_issuer: issuer,
        certificate_url: certificateUrl, website: website.value,
        logo_url: logoImage.url, cover_url: coverImage.url,
        total_sites: (total as any).value, active_sites: (active as any).value,
        completed_sales: (sales as any).value, developing_sites: (developing as any).value,
      };
    }

    // A sign up that stopped before the code was entered starts again here.
    let userId = existing?.id ?? '';
    if (existing) {
      updateUserFields(existing.id, { phone, ...(rs ?? {}), ...(wantsAgent ? { avatar_url: avatarUrl ?? null } : {}) });
    } else {
      const role = wantsRs ? 'rs' : wantsAgent ? 'agent' : 'user';
      const user = createUser({
        email,
        full_name: fullName,
        password,
        phone,
        role,
        email_verified: false,
        phone_verified: false,
        ...(wantsAgent ? { avatar_url: avatarUrl } : {}),
        ...(rs ?? {}),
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
        logServer({ level: 'error', action: 'email', summary: 'Could not send the sign-up code by email', detail: mailed.reason || null });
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

    logActivityFor(userId, {
      action: existing ? 'update' : 'create',
      entity: wantsRs ? 'rs_account' : 'user',
      entityId: userId,
      summary: wantsRs ? `New RS account registration: ${rs?.agency || fullName}` : `New account sign-up: ${fullName}`,
      detail: `Code sent by ${delivery}.`,
    });
    return NextResponse.json({ verification_required: true, via: 'phone', delivery, phone, email });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Sign up failed.' }, { status: 500 });
  }
}
