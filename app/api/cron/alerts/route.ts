import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { recentlyAvailableProperties } from '@/lib/db';
import { alertMatchingSearches } from '@/lib/alerts';

/**
 * Run the saved-search alerts for listings that went live recently.
 *
 * Call it with the secret:  Authorization: Bearer <CRON_SECRET>
 * or from an admin session. It is safe to call often: a buyer never gets the
 * same listing twice.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get('authorization') || '';
  const bySecret = Boolean(secret) && header === `Bearer ${secret}`;

  if (!bySecret) {
    const user = await getSessionUser();
    if (!user || user.role !== 'admin') {
      return NextResponse.json({ error: 'Not allowed. Send the cron secret or log in as admin.' }, { status: 403 });
    }
  }

  const listings = recentlyAvailableProperties(30);
  let matched = 0;
  let sent = 0;
  let emailReady = false;
  let reason: string | undefined;

  for (const row of listings) {
    const result = await alertMatchingSearches(String(row.id));
    matched += result.matched;
    sent += result.sent;
    emailReady = result.emailReady;
    if (!reason && result.reason) reason = result.reason;
  }

  return NextResponse.json({ checked: listings.length, matched, sent, emailReady, reason });
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
