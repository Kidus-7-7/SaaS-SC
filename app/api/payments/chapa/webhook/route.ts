import { NextResponse } from 'next/server';
import { getPaymentByRef, completePayment, markPaymentFailed, findUserById, getPlan } from '@/lib/db';
import { verifyPayment, webhookIsValid } from '@/lib/chapa';
import { notifyUser } from '@/lib/notify';
import { logActivityFor, logServer } from '@/lib/activity';

export const dynamic = 'force-dynamic';

/** Chapa calls this on the server after a payment attempt. */
export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!webhookIsValid(rawBody, request.headers)) {
    return NextResponse.json({ error: 'Bad signature.' }, { status: 401 });
  }

  let payload: any = {};
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Bad body.' }, { status: 400 });
  }

  const txRef = String(payload?.tx_ref || payload?.trx_ref || payload?.data?.tx_ref || '');
  const payment = getPaymentByRef(txRef);
  if (!payment) return NextResponse.json({ error: 'Unknown reference.' }, { status: 404 });

  if (payment.status === 'completed') return NextResponse.json({ received: true });

  const result = await verifyPayment(txRef);
  const amountOk = result.amount === undefined || Math.abs(result.amount - Number(payment.amount)) < 0.01;
  if (!result.ok || result.currency !== 'ETB' || !amountOk) {
    markPaymentFailed(txRef);
    logServer({ level: 'warn', action: 'payment', summary: `Webhook check failed for ${txRef}`, detail: result.message || 'Chapa did not confirm the payment.' });
    logActivityFor(payment.user_id, { action: 'update', entity: 'payment', entityId: payment.id, summary: `Payment ${payment.ref} failed (${payment.amount} ETB)` });
    return NextResponse.json({ received: true });
  }

  const done = completePayment(txRef, result.reference);
  if (done.ok && done.payment) {
    logActivityFor(done.payment.user_id, { action: 'update', entity: 'payment', entityId: done.payment.id, summary: `Payment ${done.payment.ref} completed (${done.payment.amount} ETB)` });
    logServer({ level: 'info', action: 'payment', summary: `Payment ${done.payment.ref} completed (${done.payment.amount} ETB)` });
    if (done.payment.kind === 'ad') {
      const ad = 'ad' in done ? (done.ad as Record<string, any> | null) : null;
      void notifyUser(String(done.payment.user_id), {
        kind: 'payment',
        subject: 'Ad payment received',
        text: `Your payment of ${done.payment.amount} ETB for "${ad?.title || 'your ad'}" was received. The ad now waits for admin review.`,
      }).catch(() => {});
    } else {
      const plan = getPlan(String(done.payment.plan_code || ''));
      void notifyUser(String(done.payment.user_id), {
        kind: 'payment',
        subject: 'Payment received',
        text: `Your payment of ${done.payment.amount} ETB${plan ? ' for the ' + plan.name + ' plan' : ''} was received.`,
      }).catch(() => {});
    }
  }
  return NextResponse.json({ received: true });
}
