import { NextResponse } from 'next/server';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { createAd, createPendingAdPayment, markPaymentFailed } from '@/lib/db';
import { AD_TYPE_VALUES, AD_SLOT_VALUES, AD_SHOWN_DAYS, adSlotPrice, adSlotLabel, adTypeLabel, normalizeAdLink } from '@/lib/utils/ads';
import { chapaConfigured, initializePayment } from '@/lib/chapa';
import { logActivity, logServer } from '@/lib/activity';
import { maintenanceForRequest, flagEnabled } from '@/lib/ops/settings';

/**
 * An approved Real Estate (RS) account books an ad and starts the payment.
 * The ad is saved as "pending_payment" and goes to admin review after the
 * payment is confirmed.
 */
export async function POST(request: Request) {
  const user = await getSessionUser();
  const maintenance = maintenanceForRequest(request, user?.role);
  if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });
  if (!user) return NextResponse.json({ error: 'Log in to book and pay for an ad.' }, { status: 401 });
  if (user.role !== 'rs' || !canPublishAds(user)) {
    return NextResponse.json(
      { error: 'Only approved Real Estate (RS) accounts can book and pay for ads from the RS dashboard.' },
      { status: 403 },
    );
  }

  if (!flagEnabled('ad_submissions')) {
    return NextResponse.json({ error: 'New ad submissions are paused by the administrator. Please try again later.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const advertiser = String(body.advertiser || user.agency || user.full_name || '').trim();
  const title = String(body.title || '').trim();
  const adType = String(body.ad_type || '');
  const slot = String(body.slot || '');
  const imageUrl = String(body.image_url || '').trim() || undefined;

  if (!advertiser || !title) {
    return NextResponse.json({ error: 'Business name and ad headline are required.' }, { status: 400 });
  }
  if (!AD_TYPE_VALUES.includes(adType)) {
    return NextResponse.json({ error: 'Choose the type of ad you want.' }, { status: 400 });
  }
  if (!AD_SLOT_VALUES.includes(slot)) {
    return NextResponse.json({ error: 'Choose where the ad should show.' }, { status: 400 });
  }
  if (adType === 'banner' && !imageUrl) {
    return NextResponse.json({ error: 'A banner image ad needs a picture. Upload one in the ad form.' }, { status: 400 });
  }
  if (imageUrl && !/^(\/uploads\/|https?:\/\/)/i.test(imageUrl)) {
    return NextResponse.json({ error: 'The ad picture must be an uploaded picture or a full https image link.' }, { status: 400 });
  }
  const link = normalizeAdLink(body.link_url);
  if (!link.ok) {
    return NextResponse.json({ error: 'Enter your business website link, for example https://www.yourcompany.com.' }, { status: 400 });
  }
  if (!chapaConfigured()) {
    logServer({ level: 'warn', action: 'payment', summary: 'RS ad booking stopped: online payment is not set up yet', detail: `${advertiser} — ${title}`, actor: user });
    return NextResponse.json(
      { error: 'Online payment is not set up yet. Add CHAPA_SECRET_KEY on the server.' },
      { status: 503 },
    );
  }

  const price = adSlotPrice(slot);
  const adId = createAd({
    advertiser,
    title,
    body: String(body.body || ''),
    image_url: imageUrl,
    link_url: link.value,
    slot,
    ad_type: adType,
    price,
    userId: user.id,
    status: 'pending_payment',
  });

  const payment = createPendingAdPayment(user.id, adId, price);
  logActivity(user, {
    action: 'create',
    entity: 'ad',
    entityId: adId,
    summary: `Booked the ad "${title}" for ${advertiser} (waiting for payment)`,
    detail: `${adType} in the ${slot} spot · ${price} ETB`,
  });
  const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, '');
  const [firstName, ...rest] = String(user.full_name || '').split(' ');
  const result = await initializePayment({
    amount: price,
    txRef: String(payment.ref),
    email: user.email,
    firstName,
    lastName: rest.join(' '),
    phone: user.phone || undefined,
    callbackUrl: `${origin}/api/payments/chapa/webhook`,
    returnUrl: `${origin}/api/payments/chapa/verify?tx_ref=${encodeURIComponent(String(payment.ref))}`,
    title: 'Addis Balebet - ad booking',
    description: `${adTypeLabel(adType)} in ${adSlotLabel(slot)}, ${AD_SHOWN_DAYS} shown days`,
  });

  if (!result.checkout_url) {
    markPaymentFailed(String(payment.ref));
    logServer({ level: 'error', action: 'payment', summary: `Could not start the payment for the ad booking "${title}"`, detail: result.message || null, actor: user });
    return NextResponse.json({ error: result.message || 'Could not reach Chapa.' }, { status: 502 });
  }

  logServer({ level: 'info', action: 'payment', summary: `Started the payment for the ad booking "${title}" (${price} ETB)`, actor: user });
  return NextResponse.json({ checkout_url: result.checkout_url, tx_ref: payment.ref, ad_id: adId });
}
