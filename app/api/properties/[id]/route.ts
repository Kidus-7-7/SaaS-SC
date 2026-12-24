import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getProperty, setPropertyStatus, deleteProperty, toggleSaved } from '@/lib/db';

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = getProperty(id);
  if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  return NextResponse.json(property);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { id } = await params;
  const property = getProperty(id);

  if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  const owns = property.owner_id === user.id || property.agent_id === user.id;

  const body = await request.json();
  if (body.action === 'save') {
    const saved = toggleSaved(user.id, id);
    return NextResponse.json({ saved });
  }

  if (!owns) return NextResponse.json({ error: 'This is not your listing.' }, { status: 403 });
  const status = String(body.status || '');
  if (!['available', 'sold', 'rented', 'pending'].includes(status)) {
    return NextResponse.json({ error: 'Unknown status.' }, { status: 400 });
  }
  return NextResponse.json({ property: setPropertyStatus(id, status) });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { id } = await params;
  const property = getProperty(id);
  if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  if (property.owner_id !== user.id && user.role !== 'admin') {
    return NextResponse.json({ error: 'This is not your listing.' }, { status: 403 });
  }
  deleteProperty(id);
  return NextResponse.json({ ok: true });
}
