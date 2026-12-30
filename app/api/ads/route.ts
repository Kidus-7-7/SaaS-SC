import { NextResponse } from 'next/server';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { createAd } from '@/lib/db';
import { AD_TYPE_VALUES } from '@/lib/utils/ads';

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to book an ad.' }, { status: 401 });
  if (!canPublishAds(user)) {
    const waiting = user.role === 'rs';
    return NextResponse.json(
      {
        error: waiting
          ? 'Your Real Estate (RS) account is waiting for admin approval. You can book ads after an admin approves it.'
          : 'Only approved Real Estate (RS) company accounts and admins can book ads. Sign up as a Real Estate company to book a slot.',
      },
      { status: 403 },
    );
  }

  const body = await request.json();
  const advertiser = String(body.advertiser || '').trim();
  const title = String(body.title || '').trim();
  if (!advertiser || !title) return NextResponse.json({ error: 'Business name and ad title are required.' }, { status: 400 });

  const adType = String(body.ad_type || '');
  if (!AD_TYPE_VALUES.includes(adType)) {
    return NextResponse.json({ error: 'Choose the type of ad you want.' }, { status: 400 });
  }

  const imageUrl = String(body.image_url || '') || undefined;
  if (adType === 'banner' && !imageUrl) {
    return NextResponse.json({ error: 'A banner image ad needs an image link.' }, { status: 400 });
  }

  createAd({
    advertiser,
    title,
    body: String(body.body || ''),
    image_url: imageUrl,
    link_url: String(body.link_url || '') || undefined,
    slot: ['home', 'sidebar', 'list'].includes(body.slot) ? body.slot : 'sidebar',
    ad_type: adType,
    price: Number(body.price) || 0,
  });

  return NextResponse.json({ ok: true });
}
