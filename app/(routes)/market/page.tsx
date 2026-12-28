import Link from 'next/link';
import { TrendingUp, Building2, Users, Banknote } from 'lucide-react';
import { marketTrends } from '@/lib/db';
import { formatCurrency } from '@/lib/utils/format';
import { Button } from '@/components/ui/button';

export const metadata = {
  title: 'Market trends | Addis Balebet',
  description: 'What homes in Addis Ababa ask for, area by area, from the listings on Addis Balebet.',
};

const money = (value: number | null) => (value === null ? '—' : formatCurrency(value));

export default function MarketPage() {
  const data = marketTrends();
  const maxMonth = Math.max(1, ...data.months.map((month) => month.total));
  const maxPerSqm = Math.max(...data.areas.map((area) => Number(area.per_sqm ?? 0)), 1);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Market trends</h1>
        <p className="text-gray-600 mt-1">
          What homes in Addis Ababa ask for, area by area. The numbers come from the listings on Addis Balebet, not
          from an official survey.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-lg border p-5">
          <p className="flex items-center gap-2 text-sm text-gray-600"><Building2 className="h-4 w-4" /> Homes for sale or rent</p>
          <p className="text-3xl font-bold mt-1">{data.totals.listings}</p>
        </div>
        <div className="rounded-lg border p-5">
          <p className="flex items-center gap-2 text-sm text-gray-600"><Banknote className="h-4 w-4" /> Average price per m²</p>
          <p className="text-2xl font-bold mt-1">{money(data.totals.perSqm)}</p>
        </div>
        <div className="rounded-lg border p-5">
          <p className="flex items-center gap-2 text-sm text-gray-600"><TrendingUp className="h-4 w-4" /> Average rent</p>
          <p className="text-2xl font-bold mt-1">{money(data.totals.avgRent)}<span className="text-sm font-normal text-gray-500"> /month</span></p>
        </div>
        <div className="rounded-lg border p-5">
          <p className="flex items-center gap-2 text-sm text-gray-600"><Users className="h-4 w-4" /> Verified agents</p>
          <p className="text-3xl font-bold mt-1">{data.totals.agents}</p>
        </div>
      </div>

      <section className="mt-8 rounded-lg border p-6">
        <h2 className="text-xl font-semibold">New homes on the site</h2>
        <p className="text-sm text-gray-600 mt-1">Listings added in the last months, by month.</p>
        {data.months.length === 0 ? (
          <p className="mt-4 text-sm text-gray-600">No new listing in the last six months.</p>
        ) : (
          <>
            <div className="mt-6 flex items-end gap-4">
              {data.months.map((month) => (
                <div key={month.month} className="flex-1 flex flex-col items-center justify-end gap-1">
                  <span className="text-xs font-medium text-gray-700">{month.total}</span>
                  <div className="w-full flex flex-col justify-end" style={{ height: 150 }}>
                    <div
                      className="w-full bg-green-500"
                      style={{ height: month.for_rent ? Math.max(4, (month.for_rent / maxMonth) * 150) : 0 }}
                      title={`${month.for_rent} for rent`}
                    />
                    <div
                      className="w-full bg-blue-600 rounded-t"
                      style={{ height: month.for_sale ? Math.max(4, (month.for_sale / maxMonth) * 150) : 0 }}
                      title={`${month.for_sale} for sale`}
                    />
                  </div>
                  <span className="text-[11px] text-gray-500">{month.month}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap gap-4 text-xs text-gray-600">
              <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm bg-blue-600" /> For sale</span>
              <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded-sm bg-green-500" /> For rent</span>
            </div>
          </>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold mb-3">Prices by area</h2>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">Area</th>
                <th className="p-3">For sale</th>
                <th className="p-3">For rent</th>
                <th className="p-3">Average per m²</th>
                <th className="p-3">Average rent</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {data.areas.map((area) => (
                <tr key={area.sub_city} className="border-t">
                  <td className="p-3 font-medium">{area.sub_city}</td>
                  <td className="p-3">{area.for_sale}</td>
                  <td className="p-3">{area.for_rent}</td>
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <span className="w-24 shrink-0">{money(area.per_sqm)}</span>
                      {area.per_sqm !== null && (
                        <span className="hidden sm:block h-2 rounded bg-blue-200" style={{ width: `${Math.max(4, (area.per_sqm / maxPerSqm) * 90)}px` }} />
                      )}
                    </div>
                  </td>
                  <td className="p-3">{money(area.avg_rent)}</td>
                  <td className="p-3 text-right">
                    <Link href={`/properties/list/buy?sub_city=${encodeURIComponent(area.sub_city)}`} className="text-sm font-medium underline">
                      See homes
                    </Link>
                  </td>
                </tr>
              ))}
              {data.areas.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center text-gray-600">No listing yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold mb-3">By property type</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.types.map((type) => (
            <div key={type.property_type} className="rounded-lg border p-5">
              <p className="font-semibold capitalize">{type.property_type}</p>
              <p className="text-sm text-gray-600 mt-1">{type.total} {type.total === 1 ? 'listing' : 'listings'}</p>
              <p className="mt-2 text-sm text-gray-700">Average sale price: <span className="font-medium">{money(type.avg_sale)}</span></p>
              <p className="text-sm text-gray-700">Average rent: <span className="font-medium">{money(type.avg_rent)}</span></p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-lg border bg-gray-50 p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold">Want the full picture for your listing?</h2>
          <p className="text-sm text-gray-600">Agents on a paid plan see views and leads for each of their homes.</p>
        </div>
        <Link href="/analytics"><Button variant="outline">Open analytics</Button></Link>
      </section>
    </div>
  );
}
