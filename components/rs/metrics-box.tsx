'use client';

import { useT } from '@/components/language-provider';

/** A small, light summary of a Real Estate (RS) company. */
export function RsMetricsBox({
  active,
  total,
  completed,
  developing,
}: {
  active: number;
  total: number;
  completed: number;
  developing: number;
}) {
  const t = useT().rsMetrics;
  const rows: { label: string; value: number; hint?: string }[] = [
    { label: t.sitesWithActiveAds, value: active, hint: t.liveListingsNow },
    { label: t.totalSites, value: total },
    { label: t.satisfiedHomeowners, value: completed },
    { label: t.sitesUnderDevelopment, value: developing },
  ];

  return (
    <aside className="rounded-lg border border-gray-200 bg-gray-50/80 p-4 text-sm" data-testid="rs-metrics">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.summary}</h2>
      <dl className="mt-3 space-y-3">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-3">
            <dt className="text-gray-600">
              {row.label}
              {row.hint && <span className="block text-[11px] text-gray-400">{row.hint}</span>}
            </dt>
            <dd className="text-lg font-semibold text-gray-900 tabular-nums">{row.value.toLocaleString()}</dd>
          </div>
        ))}
      </dl>
    </aside>
  );
}