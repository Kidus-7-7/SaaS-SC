import { NextResponse } from 'next/server';
import { estimateQueueForSlot } from '@/lib/db';
import { AD_SLOT_VALUES } from '@/lib/utils/ads';

export const dynamic = 'force-dynamic';

/** Public queue estimate for a place: how many ads wait, line place, and first show day. */
export async function GET(request: Request) {
  const slot = new URL(request.url).searchParams.get('slot') || '';
  if (!AD_SLOT_VALUES.includes(slot)) {
    return NextResponse.json({ error: 'Unknown ad place.' }, { status: 400 });
  }
  return NextResponse.json({ slot, ...estimateQueueForSlot(slot) });
}
