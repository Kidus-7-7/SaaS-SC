import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { analyticsFor, mySubscription } from '@/lib/db';
import { formatCurrency } from '@/lib/utils/format';
import { Button } from '@/components/ui/button';

export default async function AnalyticsPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role === 'user') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14 text-center">
        <h1 className="text-2xl font-bold">Analytics is for agents and owners</h1>
        <p className="text-gray-600 mt-2">Add a listing, upgrade your plan, or create an agent account to see how buyers find you.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/pricing"><Button>See plans</Button></Link>
          <Link href="/sell"><Button variant="outline">Add a listing</Button></Link>
        </div>
      </div>
    );
  }

  const data = analyticsFor(user.id);
  const subscription = mySubscription(user.id);
  const maxViews = Math.max(1, ...data.daily.map((d: any) => Number(d.views)));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Listing analytics</h1>
          <p className="text-gray-600 mt-1">How buyers interact with your listings.</p>
        </div>
        <p className="text-sm text-gray-600">
          Plan: <span className="font-medium text-gray-900">{subscription ? subscription.plan_name : 'Basic'}</span>
          {!subscription && <Link href="/pricing" className="ml-2 underline">Upgrade for more insight</Link>}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Listings', data.totals.listings],
          ['Total views', data.totals.views],
          ['Leads', data.totals.leads],
          ['Saved', data.totals.saves],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border p-5">
            <p className="text-sm text-gray-600">{label}</p>
            <p className="text-3xl font-bold mt-1">{value as number}</p>
          </div>
        ))}
      </div>

      <section className="mt-8 rounded-lg border p-6">
        <h2 className="text-xl font-semibold mb-4">Views in the last 14 days</h2>
        {data.daily.length === 0 ? (
          <p className="text-sm text-gray-600">No views recorded yet.</p>
        ) : (
          <div className="flex items-end gap-2 h-40">
            {data.daily.map((day: any) => (
              <div key={day.day} className="flex-1 flex flex-col items-center justify-end gap-1">
                <div
                  className="w-full rounded-t bg-blue-600"
                  style={{ height: `${Math.max(4, (Number(day.views) / maxViews) * 100)}%` }}
                  title={`${day.views} views`}
                />
                <span className="text-[10px] text-gray-500">{day.day.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-xl font-semibold mb-4">Per listing</h2>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">Listing</th>
                <th className="p-3">Price</th>
                <th className="p-3">Status</th>
                <th className="p-3">Views</th>
                <th className="p-3">Leads</th>
                <th className="p-3">Saved</th>
              </tr>
            </thead>
            <tbody>
              {data.properties.map((p: any) => (
                <tr key={p.id} className="border-t">
                  <td className="p-3"><Link href={`/properties/${p.id}`} className="font-medium hover:underline">{p.title}</Link></td>
                  <td className="p-3">{formatCurrency(p.price)}</td>
                  <td className="p-3 capitalize">{p.status}</td>
                  <td className="p-3">{p.views}</td>
                  <td className="p-3">{p.leads}</td>
                  <td className="p-3">{p.saves}</td>
                </tr>
              ))}
              {data.properties.length === 0 && (
                <tr><td colSpan={6} className="p-6 text-center text-gray-600">No listing yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
