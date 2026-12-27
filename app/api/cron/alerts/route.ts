import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { runAllAlerts } from '@/lib/alerts';

/**
 * Run the saved-search alerts for listings that went live recently.
 *
 * Call it with the secret:  Authorization: Bearer <CRON_SECRET>
 * or from an admin session. It is safe to call often: a buyer never gets the
 * same listing twice.
 *
 * The app also runs this on its own every hour (see instrumentation.ts), so
 * this route is only a manual trigger.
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

  return NextResponse.json(await runAllAlerts(30));
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
