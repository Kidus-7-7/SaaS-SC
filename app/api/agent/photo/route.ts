import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { updateUserFields } from '@/lib/db';
import { saveUpload } from '@/lib/uploads';
import { logActivity } from '@/lib/activity';

const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'];
const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

/** An agent uploads a profile photo for the public agent profile. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  if (user.role !== 'agent') {
    return NextResponse.json({ error: 'Only agent accounts can upload a profile photo.' }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: 'Send the photo as a form file.' }, { status: 400 });
  }

  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: 'Choose a profile photo.' }, { status: 400 });
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return NextResponse.json({ error: 'The image is too big. Keep it under 4 MB.' }, { status: 400 });
  }

  const saved = await saveUpload(file, IMAGE_EXTS);
  if (!saved) {
    return NextResponse.json({ error: 'The image must be a JPG, PNG or WebP file.' }, { status: 400 });
  }

  updateUserFields(user.id, { avatar_url: saved.url });
  logActivity(user, {
    action: 'update',
    entity: 'agent_profile',
    entityId: user.id,
    summary: `Uploaded a new profile photo for agent "${user.full_name}"`,
  });
  return NextResponse.json({ ok: true, url: saved.url });
}
