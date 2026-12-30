import { createHmac, timingSafeEqual } from 'node:crypto';

const BASE_URL = process.env.CHAPA_API_BASE || 'https://api.chapa.co/v1';

export function chapaConfigured() {
  return Boolean(process.env.CHAPA_SECRET_KEY);
}

function secretKey() {
  const key = process.env.CHAPA_SECRET_KEY;
  if (!key) throw new Error('CHAPA_SECRET_KEY is not set.');
  return key;
}

type InitializeInput = {
  amount: number;
  txRef: string;
  email: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  callbackUrl: string;
  returnUrl: string;
  title?: string;
  description?: string;
};

export type ChapaInitializeResult = {
  checkout_url?: string;
  message?: string;
  status?: string;
};

export async function initializePayment(input: InitializeInput): Promise<ChapaInitializeResult> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/transaction/initialize`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amount.toFixed(2),
      currency: 'ETB',
      email: input.email,
      first_name: input.firstName || '',
      last_name: input.lastName || '',
      phone_number: input.phone || undefined,
      tx_ref: input.txRef,
      callback_url: input.callbackUrl,
      return_url: input.returnUrl,
      customization: {
        title: input.title || 'Addis Balebet subscription',
        description: input.description || 'Subscription payment',
      },
    }),
      cache: 'no-store',
    });
  } catch {
    return { message: 'Could not reach Chapa. Check the internet connection on the server and try again.' };
  }

  const json = (await res.json().catch(() => ({}))) as { status?: string; message?: string; data?: { checkout_url?: string } };
  if (!res.ok || !json.data?.checkout_url) {
    return { message: json.message || 'Chapa did not return a payment link.' };
  }
  return { checkout_url: json.data.checkout_url, message: json.message, status: json.status };
}

export type ChapaVerifyResult = {
  ok: boolean;
  status?: string;
  amount?: number;
  currency?: string;
  reference?: string;
  message?: string;
};

export async function verifyPayment(txRef: string): Promise<ChapaVerifyResult> {
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/transaction/verify/${encodeURIComponent(txRef)}`, {
      headers: { Authorization: `Bearer ${secretKey()}` },
      cache: 'no-store',
    });
  } catch {
    return { ok: false, message: 'Could not reach Chapa.' };
  }
  const json = (await res.json().catch(() => ({}))) as {
    status?: string;
    message?: string;
    data?: { status?: string; amount?: number | string; currency?: string; reference?: string; tx_ref?: string };
  };
  const data = json.data;
  return {
    ok: Boolean(res.ok && data && data.status === 'success'),
    status: data?.status,
    amount: data?.amount === undefined ? undefined : Number(data.amount),
    currency: data?.currency,
    reference: data?.reference,
    message: json.message,
  };
}

/**
 * Chapa sends the same secret back as an HMAC (header `chapa-signature`)
 * and HMAC of the raw body (header `x-chapa-signature`).
 * Accept the request when at least one header matches.
 */
export function webhookIsValid(rawBody: string, headers: Headers) {
  const secret = process.env.CHAPA_WEBHOOK_SECRET;
  if (!secret) return false;
  const expectedSecret = createHmac('sha256', secret).update(secret).digest('hex');
  const expectedBody = createHmac('sha256', secret).update(rawBody).digest('hex');
  const received = [
    headers.get('chapa-signature') || '',
    headers.get('x-chapa-signature') || '',
  ].filter(Boolean);

  return received.some((value) => {
    const a = Buffer.from(value);
    for (const expected of [expectedSecret, expectedBody]) {
      const b = Buffer.from(expected);
      if (a.length === b.length && timingSafeEqual(a, b)) return true;
    }
    return false;
  });
}
