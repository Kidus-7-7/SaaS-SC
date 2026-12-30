import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createPost, getTopic } from '@/lib/db';
import { logActivity } from '@/lib/activity';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to reply.' }, { status: 401 });
  const { id } = await params;
  if (!getTopic(id)) return NextResponse.json({ error: 'Topic not found.' }, { status: 404 });

  const body = await request.json();
  const text = String(body.body || '').trim();
  if (!text) return NextResponse.json({ error: 'Write a reply first.' }, { status: 400 });

  createPost({ topic_id: id, user_id: user.id, body: text });
  logActivity(user, { action: 'create', entity: 'forum_post', entityId: id, summary: 'Replied to a forum topic', detail: text.slice(0, 200) });
  return NextResponse.json({ ok: true });
}
