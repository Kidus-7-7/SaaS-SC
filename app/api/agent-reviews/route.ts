import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { saveAgentReview } from '@/lib/db';
import { logActivity } from '@/lib/activity';

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to write a review.' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const agentId = String(body.agent_id || '').trim();
  const rating = Number(body.rating);
  const text = String(body.body || '').trim();

  if (!agentId) return NextResponse.json({ error: 'Choose an agent first.' }, { status: 400 });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: 'Pick a rating from 1 to 5 stars.' }, { status: 400 });
  }
  if (text.length > 800) {
    return NextResponse.json({ error: 'Keep the review under 800 characters.' }, { status: 400 });
  }

  const result = saveAgentReview({
    agent_id: agentId,
    user_id: user.id,
    rating,
    body: text.slice(0, 800),
  });
  if ('error' in result) return NextResponse.json({ error: result.error }, { status: 400 });
  logActivity(user, {
    action: 'create',
    entity: 'agent_review',
    entityId: agentId,
    summary: `Wrote a ${rating}-star review for an agent`,
    detail: text.slice(0, 200) || null,
  });
  return NextResponse.json({ review: result.review }, { status: 201 });
}
