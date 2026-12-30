import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findUserById, updateUserFields } from '@/lib/db';
import { normalizePhone } from '@/lib/utils/phone';
import { normalizeWebsite } from '@/lib/utils/website';
import { logActivity } from '@/lib/activity';

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  if (user.role !== 'rs') {
    return NextResponse.json({ error: 'Only Real Estate (RS) accounts can change this profile.' }, { status: 403 });
  }

  const body = await request.json();
  const fields: Record<string, string | number | null> = {};

  const text = (key: 'agency' | 'license_number' | 'certificate_no' | 'certificate_issuer') => {
    if (body[key] === undefined) return null;
    const value = String(body[key]).trim();
    if (!value) return `Please fill in the ${key.replace('_', ' ')}.`;
    fields[key] = value;
    return null;
  };

  for (const key of ['agency', 'license_number', 'certificate_no', 'certificate_issuer'] as const) {
    const problem = text(key);
    if (problem) return NextResponse.json({ error: problem }, { status: 400 });
  }

  if (body.bio !== undefined) {
    const bio = String(body.bio).trim();
    if (bio.length < 20) {
      return NextResponse.json({ error: 'The company background must have at least 20 characters.' }, { status: 400 });
    }
    fields.bio = bio;
  }

  if (body.website !== undefined) {
    const website = normalizeWebsite(String(body.website ?? ''));
    if (!website.ok) {
      return NextResponse.json(
        { error: 'Enter a full website address, for example https://www.yourcompany.com, or leave it empty.' },
        { status: 400 },
      );
    }
    fields.website = website.value;
  }

  if (body.phone !== undefined) {
    const phone = normalizePhone(String(body.phone));
    if (!phone) {
      return NextResponse.json({ error: 'Enter an Ethiopian mobile number, for example 0911 234 567.' }, { status: 400 });
    }
    fields.phone = phone;
  }

  for (const key of ['total_sites', 'completed_sales', 'developing_sites'] as const) {
    if (body[key] === undefined) continue;
    const value = Number(body[key]);
    if (!Number.isFinite(value) || value < 0 || !Number.isInteger(value)) {
      return NextResponse.json(
        { error: `${key.replace(/_/g, ' ')} must be a whole number, 0 or more.` },
        { status: 400 },
      );
    }
    fields[key] = value;
  }

  if (!Object.keys(fields).length) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }

  updateUserFields(user.id, fields);
  logActivity(user, {
    action: 'update',
    entity: 'rs_account',
    entityId: user.id,
    summary: `Updated the RS company profile "${fields.agency || user.agency || user.full_name}"`,
    detail: `Changed: ${Object.keys(fields).join(', ')}`,
  });
  return NextResponse.json({ ok: true, user: findUserById(user.id) });
}
