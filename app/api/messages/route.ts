import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { addMessage, canAccessInquiry, getInquiry } from '@/lib/db';
import { notifyUser } from '@/lib/notify';
import { logActivity } from '@/lib/activity';
import { maintenanceForRequest } from '@/lib/ops/settings';

export async function POST(request: Request) {
  const user = await getSessionUser();
  const maintenance = maintenanceForRequest(request, user?.role);
  if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });
  if (!user) return NextResponse.json({ error: 'Log in to reply.' }, { status: 401 });

  const body = await request.json();
  const inquiryId = String(body.inquiry_id || '');
  const text = String(body.body || '').trim();
  if (!text) return NextResponse.json({ error: 'Write a message first.' }, { status: 400 });
  if (!canAccessInquiry(inquiryId, user.id)) {
    return NextResponse.json({ error: 'You cannot reply to this conversation.' }, { status: 403 });
  }
  addMessage(inquiryId, user.id, text);
  logActivity(user, { action: 'create', entity: 'message', entityId: inquiryId, summary: 'Replied to a conversation', detail: text.slice(0, 200) });

  // Tell everyone else in the thread that a new reply arrived.
  const inquiry = getInquiry(inquiryId);
  if (inquiry) {
    const recipients = [inquiry.buyer_id, inquiry.agent_id, inquiry.owner_id]
      .filter((id: any) => id && id !== user.id);
    for (const rid of recipients) {
      void notifyUser(String(rid), {
        kind: 'message',
        subject: `New reply on ${inquiry.property_title || 'your conversation'}`,
        text: `${user.full_name}: ${text}`,
      }).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true });
}
