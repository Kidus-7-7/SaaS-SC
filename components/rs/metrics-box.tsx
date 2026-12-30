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
  const rows: { label: string; value: number; hint?: string }[] = [
    { label: 'Sites with active ads', value: active, hint: 'Live listings now' },
    { label: 'Total sites', value: total },
    { label: 'Satisfied homeowners / completed sales', value: completed },
    { label: 'Sites under development', value: developing },
  ];

  return (
    <aside className="rounded-lg border border-gray-200 bg-gray-50/80 p-4 text-sm" data-testid="rs-metrics">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Summary</h2>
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
