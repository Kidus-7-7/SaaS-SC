import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { updateUserFields } from '@/lib/db';
import { saveUpload } from '@/lib/uploads';
import { logActivity } from '@/lib/activity';

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** A Real Estate (RS) account uploads its logo or its cover photo. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  if (user.role !== 'rs') {
    return NextResponse.json({ error: 'Only Real Estate (RS) accounts can upload a logo or a cover photo.' }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Send the picture as a form file.' }, { status: 400 });
  }

  const kind = String(form.get('kind') || '');
  if (kind !== 'logo' && kind !== 'cover') {
    return NextResponse.json({ error: 'Choose a logo or a cover photo.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: `Choose a ${kind === 'logo' ? 'logo' : 'cover photo'} image.` }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: 'The image is too big. Keep it under 4 MB.' }, { status: 400 });
  }

  const saved = await saveUpload(file, IMAGE_EXTS);
  if (!saved) {
    return NextResponse.json({ error: 'The image must be a JPG, PNG or WebP file.' }, { status: 400 });
  }

  const field = kind === 'logo' ? 'logo_url' : 'cover_url';
  updateUserFields(user.id, { [field]: saved.url });
  logActivity(user, {
    action: 'update',
    entity: 'rs_account',
    entityId: user.id,
    summary: `Uploaded a new ${kind === 'logo' ? 'logo' : 'cover photo'} for "${user.agency || user.full_name}"`,
  });
  return NextResponse.json({ ok: true, kind, url: saved.url });
}
