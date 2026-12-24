import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { setPropertyStatus, setAdStatus, getProperty, adminOverview, deleteProperty } from '@/lib/db';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  return NextResponse.json(adminOverview());
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });

  const body = await request.json();
  const action = String(body.action || '');
  const id = String(body.id || '');

  if (action === 'approve_listing' || action === 'reject_listing') {
    if (!getProperty(id)) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    setPropertyStatus(id, action === 'approve_listing' ? 'available' : 'rejected');
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete_listing') {
    deleteProperty(id);
    return NextResponse.json({ ok: true });
  }

  if (action === 'approve_ad' || action === 'reject_ad') {
    setAdStatus(id, action === 'approve_ad' ? 'active' : 'rejected');
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
