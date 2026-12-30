import { NextResponse } from 'next/server';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { saveUpload } from '@/lib/uploads';
import { logActivity } from '@/lib/activity';

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** An approved Real Estate (RS) account uploads a picture for its ad. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  if (user.role !== 'rs' || !canPublishAds(user)) {
    return NextResponse.json({ error: 'Only approved Real Estate (RS) accounts can upload an ad picture.' }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Send the picture as a form file.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'Choose a picture for the ad.' }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: 'The picture is too big. Keep it under 4 MB.' }, { status: 400 });
  }

  const saved = await saveUpload(file, IMAGE_EXTS);
  if (!saved) {
    return NextResponse.json({ error: 'The picture must be a JPG, PNG or WebP file.' }, { status: 400 });
  }
  logActivity(user, {
    action: 'create',
    entity: 'upload',
    entityId: null,
    summary: `Uploaded an ad picture for "${user.agency || user.full_name}"`,
  });
  return NextResponse.json({ ok: true, url: saved.url });
}
