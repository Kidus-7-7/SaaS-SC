import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { findUserById, updateUserFields } from '@/lib/db';
import { normalizePhone } from '@/lib/utils/phone';
import { logActivity } from '@/lib/activity';

/** An agent changes the details on their public profile. */
export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  if (user.role !== 'agent') {
    return NextResponse.json({ error: 'Only agent accounts can change this profile.' }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Send the profile details as JSON.' }, { status: 400 });
  }
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }

  const fields: Record<string, string> = {};

  if (body.full_name !== undefined) {
    const fullName = String(body.full_name).trim();
    if (!fullName) return NextResponse.json({ error: 'Enter your full name.' }, { status: 400 });
    if (fullName.length > 120) {
      return NextResponse.json({ error: 'The full name is too long.' }, { status: 400 });
    }
    fields.full_name = fullName;
  }

  if (body.phone !== undefined) {
    const phone = normalizePhone(String(body.phone));
    if (!phone) {
      return NextResponse.json({ error: 'Enter an Ethiopian mobile number, for example 0911 234 567.' }, { status: 400 });
    }
    fields.phone = phone;
  }

  if (body.agency !== undefined) {
    const agency = String(body.agency).trim();
    if (!agency) return NextResponse.json({ error: 'Enter your agency or company name.' }, { status: 400 });
    if (agency.length > 120) {
      return NextResponse.json({ error: 'The agency name is too long.' }, { status: 400 });
    }
    fields.agency = agency;
  }

  if (body.license_number !== undefined) {
    const license = String(body.license_number).trim();
    if (!license) return NextResponse.json({ error: 'Enter your license number.' }, { status: 400 });
    if (license.length > 80) {
      return NextResponse.json({ error: 'The license number is too long.' }, { status: 400 });
    }
    fields.license_number = license;
  }

  if (body.bio !== undefined) {
    const bio = String(body.bio).trim();
    if (bio.length < 20) {
      return NextResponse.json({ error: 'The bio must have at least 20 characters.' }, { status: 400 });
    }
    if (bio.length > 1000) {
      return NextResponse.json({ error: 'The bio must have 1000 characters or fewer.' }, { status: 400 });
    }
    fields.bio = bio;
  }

  if (!Object.keys(fields).length) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }

  updateUserFields(user.id, fields);
  logActivity(user, {
    action: 'update',
    entity: 'agent_profile',
    entityId: user.id,
    summary: `Updated the agent profile of "${fields.full_name || user.full_name}"`,
    detail: `Changed: ${Object.keys(fields).join(', ')}`,
  });
  return NextResponse.json({ ok: true, user: findUserById(user.id) });
}
