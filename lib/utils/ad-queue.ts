import { AD_SHOWN_DAYS } from '@/lib/utils/ads';

/** The parts of an active ad the queue estimate needs. */
export type QueueAd = {
  id: string;
  days_shown: number;
  shown_days: number;
  created_at: string;
  rowid?: number;
};

export type AdQueueEstimate = {
  /** Ads that still have paid days in this place today. */
  activeCount: number;
  /** Place in line: 1 means the ad shows on the first possible day. */
  position: number;
  /** First UTC day the ad can show, as YYYY-MM-DD. */
  firstDay: string;
};

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(ms: number) {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * Work out when a new ad (30 paid days, booked now) first shows in a place.
 * Uses the same fair queue as the live ad box: the ad with the fewest shown
 * days goes first on each day; on a tie, the ad booked first goes first.
 * The new ad cannot show today, so the count starts from tomorrow (UTC).
 */
export function estimateAdStart(ads: QueueAd[], now: Date = new Date(), paidDays: number = AD_SHOWN_DAYS): AdQueueEstimate {
  const nowMs = now.getTime();
  const todayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const newCreated = new Date(nowMs).toISOString().replace('T', ' ').slice(0, 19);

  type SimAd = { key: string; days: number; paid: number; created: string; rowid: number; isNew: boolean };
  const sim: SimAd[] = ads
    .filter((a) => Number(a.shown_days) > Number(a.days_shown))
    .map((a) => ({
      key: String(a.id),
      days: Number(a.days_shown),
      paid: Number(a.shown_days),
      created: String(a.created_at),
      rowid: Number(a.rowid ?? 0),
      isNew: false,
    }));
  const activeCount = sim.length;
  sim.push({ key: '__new__', days: 0, paid: paidDays, created: newCreated, rowid: Number.MAX_SAFE_INTEGER, isNew: true });

  const shownBefore = new Set<string>();
  const maxDays = paidDays + sim.reduce((sum, a) => sum + Math.max(0, a.paid - a.days), 0) + 1;
  for (let i = 0; i < maxDays; i++) {
    const eligible = sim
      .filter((a) => a.days < a.paid)
      .sort((a, b) => a.days - b.days || (a.created < b.created ? -1 : a.created > b.created ? 1 : a.rowid - b.rowid));
    const pick = eligible[0];
    if (!pick) break;
    if (pick.isNew) {
      return { activeCount, position: shownBefore.size + 1, firstDay: dayKey(todayMs + (i + 1) * DAY_MS) };
    }
    pick.days += 1;
    shownBefore.add(pick.key);
  }
  // Should not happen with paid days, but keep a safe answer.
  return { activeCount, position: activeCount + 1, firstDay: dayKey(todayMs + (activeCount + 1) * DAY_MS) };
}
