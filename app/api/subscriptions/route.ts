import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPlan, subscribe, createPendingPayment, plansActive } from '@/lib/db';
import { chapaConfigured, initializePayment } from '@/lib/chapa';
import { logActivity, logServer } from '@/lib/activity';

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to change your plan.' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const planCode = String(body.plan_code || '');
  const plan = getPlan(planCode);
  if (!plan) return NextResponse.json({ error: 'Unknown plan.' }, { status: 400 });

  // Plans are off for now: every account has all the features.
  if (!plansActive()) {
    return NextResponse.json(
      { error: 'Plans are off for now. Every account has all the features.' },
      { status: 503 }
    );
  }

  // Free plan: no money moves, switch at once.
  if (plan.price <= 0) {
    const subscription = subscribe(user.id, planCode, 'chapa');
    logActivity(user, { action: 'create', entity: 'subscription', entityId: user.id, summary: `Switched to the free "${plan.name}" plan` });
    return NextResponse.json({ subscription });
  }

  if (!chapaConfigured()) {
    return NextResponse.json(
      { error: 'Online payment is not set up yet. Add CHAPA_SECRET_KEY on the server.' },
      { status: 503 }
    );
  }

  const payment = createPendingPayment(user.id, planCode);
  if (!payment) return NextResponse.json({ error: 'Could not start the payment.' }, { status: 500 });
  logActivity(user, { action: 'create', entity: 'payment', entityId: String(payment.id), summary: `Started a payment for the "${plan.name}" plan (${plan.price} ETB)` });

  const origin = (process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin).replace(/\/$/, '');
  const [firstName, ...rest] = String(user.full_name || '').split(' ');
  const result = await initializePayment({
    amount: Number(plan.price),
    txRef: String(payment.ref),
    email: user.email,
    firstName,
    lastName: rest.join(' '),
    phone: user.phone || undefined,
    callbackUrl: `${origin}/api/payments/chapa/webhook`,
    returnUrl: `${origin}/api/payments/chapa/verify?tx_ref=${encodeURIComponent(String(payment.ref))}`,
    title: `Addis Balebet - ${plan.name} plan`,
    description: `${plan.name} plan, one month`,
  });

  if (!result.checkout_url) {
    logServer({ level: 'error', action: 'payment', summary: `Could not start the plan payment for the "${plan.name}" plan`, detail: result.message || null, actor: user });
    return NextResponse.json({ error: result.message || 'Could not reach Chapa.' }, { status: 502 });
  }

  return NextResponse.json({ checkout_url: result.checkout_url, tx_ref: payment.ref });
}
