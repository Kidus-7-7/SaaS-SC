import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { createAd } from '@/lib/db';

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to book an ad.' }, { status: 401 });

  const body = await request.json();
  const advertiser = String(body.advertiser || '').trim();
  const title = String(body.title || '').trim();
  if (!advertiser || !title) return NextResponse.json({ error: 'Business name and ad title are required.' }, { status: 400 });

  createAd({
    advertiser,
    title,
    body: String(body.body || ''),
    image_url: String(body.image_url || '') || undefined,
    link_url: String(body.link_url || '') || undefined,
    slot: ['home', 'sidebar', 'list'].includes(body.slot) ? body.slot : 'sidebar',
    price: Number(body.price) || 0,
  });

  return NextResponse.json({ ok: true });
}
