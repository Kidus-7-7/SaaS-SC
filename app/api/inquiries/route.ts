import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createInquiry, getProperty } from '@/lib/db';
import { notifyUser } from '@/lib/notify';
import { logActivity } from '@/lib/activity';
import { maintenanceForRequest } from '@/lib/ops/settings';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const user = await getSessionUser();
    const maintenance = maintenanceForRequest(request, user?.role);
    if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });
    const propertyId = String(body.property_id || '');
    const property = getProperty(propertyId);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    // No messages about a listing that is not live yet.
    if (property.status === 'pending' || property.status === 'rejected') {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    }

    const name = String(body.name || user?.full_name || '').trim();
    const email = String(body.email || user?.email || '').trim();
    const message = String(body.message || '').trim();

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Name, email and message are required.' }, { status: 400 });
    }

    const id = createInquiry({
      property_id: propertyId,
      agent_id: property.agent_id,
      buyer_id: user?.id ?? null,
      name,
      email,
      phone: String(body.phone || '').trim() || undefined,
      message,
      kind: body.kind === 'tour' ? 'tour' : 'contact',
      preferred_date: body.preferred_date || undefined,
    });

    logActivity(user, {
      action: 'create',
      entity: 'inquiry',
      entityId: id,
      summary: `Sent a ${body.kind === 'tour' ? 'viewing request' : 'question'} about "${property.title}"`,
      detail: `From ${name} (${email}).`,
    });

    // Tell the agent (or the owner) about the new lead.
    const recipient = property.agent_id || property.owner_id;
    if (recipient) {
      const kind = body.kind === 'tour' ? 'viewing request' : 'question';
      void notifyUser(recipient, {
        kind: 'inquiry',
        subject: `New ${kind} for ${property.title}`,
        text: [
          `${name} sent a ${kind} about "${property.title}".`,
          '',
          message,
          '',
          body.preferred_date ? `Preferred date: ${body.preferred_date}` : '',
          email ? `Reply to: ${email}` : '',
          String(body.phone || '').trim() ? `Phone: ${String(body.phone).trim()}` : '',
        ].filter(Boolean).join('\n'),
      }).catch(() => {});
    }

    // Confirm to the buyer that the message was sent.
    if (user?.id) {
      void notifyUser(user.id, {
        kind: 'inquiry',
        subject: `Your message about ${property.title} was sent`,
        text: `We sent your ${body.kind === 'tour' ? 'viewing request' : 'question'} to the agent for "${property.title}". They will reply soon.`,
      }).catch(() => {});
    }

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not send the message.' }, { status: 500 });
  }
}
