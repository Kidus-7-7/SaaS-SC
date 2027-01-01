import { NextResponse } from 'next/server';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { getAd, createPendingAdPayment, markPaymentFailed } from '@/lib/db';
import { AD_SHOWN_DAYS, adSlotLabel, adTypeLabel } from '@/lib/utils/ads';
import { chapaConfigured, initializePayment } from '@/lib/chapa';
import { logActivity, logServer } from '@/lib/activity';
import { maintenanceForRequest } from '@/lib/ops/settings';

/** Pay again for an ad booking that is still waiting for its payment. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  const maintenance = maintenanceForRequest(request, user?.role);
  if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });
  if (!user) return NextResponse.json({ error: 'Log in to pay for an ad.' }, { status: 401 });
  if (user.role !== 'rs' || !canPublishAds(user)) {
    return NextResponse.json(
      { error: 'Only approved Real Estate (RS) accounts can pay for ads from the RS dashboard.' },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => ({}));
  const ad = getAd(String(body.ad_id || ''));
  if (!ad || ad.user_id !== user.id) {
    return NextResponse.json({ error: 'Ad booking not found.' }, { status: 404 });
  }
  if (!['pending_payment', 'payment_failed'].includes(String(ad.status))) {
    return NextResponse.json({ error: 'This ad booking does not need a payment now.' }, { status: 400 });
  }
  if (Number(ad.price) <= 0) {
    return NextResponse.json({ error: 'This ad booking has no price.' }, { status: 400 });
  }
  if (!chapaConfigured()) {
    logServer({ level: 'warn', action: 'payment', summary: `Ad payment stopped for "${ad.title}": online payment is not set up yet`, actor: user });
    return NextResponse.json(
      { error: 'Online payment is not set up yet. Add CHAPA_SECRET_KEY on the server.' },
      { status: 503 },
    );
  }

  const payment = createPendingAdPayment(user.id, String(ad.id), Number(ad.price));
  logActivity(user, { action: 'create', entity: 'payment', entityId: String(payment.id), summary: `Started another payment for the ad "${ad.title}" (${ad.price} ETB)` });
  const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, '');
  const [firstName, ...rest] = String(user.full_name || '').split(' ');
  const result = await initializePayment({
    amount: Number(ad.price),
    txRef: String(payment.ref),
    email: user.email,
    firstName,
    lastName: rest.join(' '),
    phone: user.phone || undefined,
    callbackUrl: `${origin}/api/payments/chapa/webhook`,
    returnUrl: `${origin}/api/payments/chapa/verify?tx_ref=${encodeURIComponent(String(payment.ref))}`,
    title: 'Addis Balebet - ad booking',
    description: `${adTypeLabel(ad.ad_type)} in ${adSlotLabel(ad.slot)}, ${AD_SHOWN_DAYS} shown days`,
  });

  if (!result.checkout_url) {
    markPaymentFailed(String(payment.ref));
    logServer({ level: 'error', action: 'payment', summary: `Could not start the ad payment for "${ad.title}"`, detail: result.message || null, actor: user });
    return NextResponse.json({ error: result.message || 'Could not reach Chapa.' }, { status: 502 });
  }

  return NextResponse.json({ checkout_url: result.checkout_url, tx_ref: payment.ref, ad_id: ad.id });
}
