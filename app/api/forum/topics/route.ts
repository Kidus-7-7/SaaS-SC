import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createTopic } from '@/lib/db';
import { logActivity } from '@/lib/activity';

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to start a discussion.' }, { status: 401 });

  const body = await request.json();
  const title = String(body.title || '').trim();
  const text = String(body.body || '').trim();
  const category = String(body.category || 'general');

  if (title.length < 6) return NextResponse.json({ error: 'The title must have at least 6 characters.' }, { status: 400 });
  if (text.length < 10) return NextResponse.json({ error: 'Write a little more in the question.' }, { status: 400 });

  const id = createTopic({ user_id: user.id, title, body: text, category });
  logActivity(user, { action: 'create', entity: 'forum_topic', entityId: id, summary: `Started the forum topic "${title}"` });
  return NextResponse.json({ id });
}
