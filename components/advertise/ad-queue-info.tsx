'use client';

import { useEffect, useState } from 'react';
import { useT } from '@/components/language-provider';

type Estimate = { activeCount: number; position: number; firstDay: string };

function formatDay(day: string) {
  const date = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return day;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Shows the line place and first show day for a new ad in the chosen place, before payment. */
export function AdQueueInfo({ slot }: { slot: string }) {
  const t = useT().rsAdBooking;
  const [data, setData] = useState<Estimate | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setData(null);
    fetch(`/api/ads/queue?slot=${encodeURIComponent(slot)}`)
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok || typeof json.position !== 'number') throw new Error('bad');
        if (alive) setData(json as Estimate);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [slot]);

  return (
    <div className="rounded-md border bg-gray-50 p-3 text-sm text-gray-700">
      {failed ? (
        <p className="text-xs text-red-600">{t.queueLoadError}</p>
      ) : !data ? (
        <p className="text-xs text-gray-500">{t.queueChecking}</p>
      ) : (
        <>
          <div className="grid gap-1 sm:grid-cols-3">
            <p>
              <span className="block text-xs text-gray-500">{t.queueNow}</span>
              <span className="font-semibold">{data.activeCount}</span>
            </p>
            <p>
              <span className="block text-xs text-gray-500">{t.queuePosition}</span>
              <span className="font-semibold">{data.position}</span>
            </p>
            <p>
              <span className="block text-xs text-gray-500">{t.queueFirstDay}</span>
              <span className="font-semibold">{formatDay(data.firstDay)}</span>
            </p>
          </div>
          <p className="mt-2 text-xs text-gray-500">{t.queueNote}</p>
        </>
      )}
    </div>
  );
}
