import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createInquiry, getProperty } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const user = await getSessionUser();
    const propertyId = String(body.property_id || '');
    const property = getProperty(propertyId);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });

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

    return NextResponse.json({ id, ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not send the message.' }, { status: 500 });
  }
}
