import { NextResponse } from 'next/server';
import { estimateQueueForSlot } from '@/lib/db';
import { AD_SLOT_VALUES } from '@/lib/utils/ads';
import { cached } from '@/lib/ops/cache';

export const dynamic = 'force-dynamic';

/** Public queue estimate for a place: how many ads wait, line place, and first show day. */
export async function GET(request: Request) {
  const slot = new URL(request.url).searchParams.get('slot') || '';
  if (!AD_SLOT_VALUES.includes(slot)) {
    return NextResponse.json({ error: 'Unknown ad place.' }, { status: 400 });
  }
  const day = new Date().toISOString().slice(0, 10);
  const estimate = cached('query', `queue:${slot}:${day}`, 10000, () => estimateQueueForSlot(slot));
  return NextResponse.json({ slot, ...estimate });
}
