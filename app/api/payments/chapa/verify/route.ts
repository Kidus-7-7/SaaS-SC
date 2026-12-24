import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getPaymentByRef, completePayment, markPaymentFailed } from '@/lib/db';
import { verifyPayment, chapaConfigured } from '@/lib/chapa';

export const dynamic = 'force-dynamic';

/** Chapa sends the buyer here after checkout. Verify on the server, then release the plan. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const txRef = url.searchParams.get('tx_ref') || '';
  const back = (state: string) => NextResponse.redirect(new URL(`/pricing?payment=${state}`, url.origin));

  const user = await getSessionUser();
  if (!user) return NextResponse.redirect(new URL(`/login?next=/pricing`, url.origin));

  const payment = getPaymentByRef(txRef);
  if (!payment || payment.user_id !== user.id) return back('failed');
  if (payment.status === 'completed') return back('success');
  if (!chapaConfigured()) return back('failed');

  const result = await verifyPayment(txRef);
  const amountOk = result.amount === undefined || Math.abs(result.amount - Number(payment.amount)) < 0.01;
  if (!result.ok || result.currency !== 'ETB' || !amountOk) {
    markPaymentFailed(txRef);
    return back('failed');
  }

  const done = completePayment(txRef, result.reference);
  return back(done.ok ? 'success' : 'failed');
}
