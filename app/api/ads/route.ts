import { NextResponse } from 'next/server';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { createAd } from '@/lib/db';
import { AD_TYPE_VALUES, AD_SLOT_VALUES, adSlotPrice, normalizeAdLink } from '@/lib/utils/ads';
import { logActivity } from '@/lib/activity';
import { maintenanceForRequest, flagEnabled } from '@/lib/ops/settings';

export async function POST(request: Request) {
  const user = await getSessionUser();
  const maintenance = maintenanceForRequest(request, user?.role);
  if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });
  if (!user) return NextResponse.json({ error: 'Log in to book an ad.' }, { status: 401 });
  // Real Estate (RS) accounts book and pay from the RS dashboard, so no RS ad skips payment.
  if (user.role === 'rs') {
    return NextResponse.json(
      { error: 'Real Estate (RS) accounts book and pay for an ad from the RS dashboard. Open your RS dashboard to book and pay.' },
      { status: 403 },
    );
  }
  if (!canPublishAds(user)) {
    return NextResponse.json(
      { error: 'Only Real Estate (RS) company accounts and admins can book ads. Sign up as a Real Estate company to book a slot.' },
      { status: 403 },
    );
  }

  if (!flagEnabled('ad_submissions')) {
    return NextResponse.json({ error: 'New ad submissions are paused by the administrator. Please try again later.' }, { status: 403 });
  }

  const body = await request.json();
  const advertiser = String(body.advertiser || '').trim();
  const title = String(body.title || '').trim();
  if (!advertiser || !title) return NextResponse.json({ error: 'Business name and ad title are required.' }, { status: 400 });

  const adType = String(body.ad_type || '');
  if (!AD_TYPE_VALUES.includes(adType)) {
    return NextResponse.json({ error: 'Choose the type of ad you want.' }, { status: 400 });
  }

  const imageUrl = String(body.image_url || '').trim() || undefined;
  if (adType === 'banner' && !imageUrl) {
    return NextResponse.json({ error: 'A banner image ad needs an image link.' }, { status: 400 });
  }

  const link = normalizeAdLink(body.link_url);
  if (!link.ok) {
    return NextResponse.json({ error: 'Enter your business website link, for example https://www.yourcompany.com.' }, { status: 400 });
  }

  const slot = AD_SLOT_VALUES.includes(String(body.slot)) ? String(body.slot) : 'sidebar';

  const adId = createAd({
    advertiser,
    title,
    body: String(body.body || ''),
    image_url: imageUrl,
    link_url: link.value,
    slot,
    ad_type: adType,
    // The price comes from the slot on the server, not from the browser.
    price: adSlotPrice(slot),
    userId: user.id,
  });

  logActivity(user, {
    action: 'create',
    entity: 'ad',
    entityId: adId,
    summary: `Created the ad request "${title}" for ${advertiser}`,
    detail: `${adType} in the ${slot} spot.`,
  });
  return NextResponse.json({ ok: true });
}
