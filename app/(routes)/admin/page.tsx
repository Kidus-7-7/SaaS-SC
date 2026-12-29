import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { adminOverview } from '@/lib/db';
import { AdminActions } from '@/components/admin/admin-actions';
import { formatCurrency } from '@/lib/utils/format';
import { adTypeLabel } from '@/lib/utils/ads';

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Admin only</h1>
        <p className="text-gray-600 mt-2">This page manages listings, ads and platform accounts.</p>
        <Link href="/" className="underline mt-4 inline-block">Back to home</Link>
      </div>
    );
  }

  const data = adminOverview();
  const pendingAds = data.ads.filter((ad: any) => ad.status === 'pending');

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div>
        <h1 className="text-3xl font-bold">Platform admin</h1>
        <p className="text-gray-600 mt-1">Review listings and ads, and follow revenue.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Listings', data.counts.properties],
          ['Users', data.counts.users],
          ['Leads', data.counts.leads],
          ['Forum topics', data.counts.topics],
          ['Revenue', formatCurrency(data.revenue)],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border p-4">
            <p className="text-sm text-gray-600">{label}</p>
            <p className="text-xl font-bold mt-1">{value as any}</p>
          </div>
        ))}
      </div>

      <section>
        <h2 className="text-xl font-bold mb-3">Listings waiting for review ({data.pending.length})</h2>
        {data.pending.length === 0 ? (
          <p className="text-gray-600 text-sm">Nothing is waiting.</p>
        ) : (
          <div className="space-y-3">
            {data.pending.map((property: any) => (
              <div key={property.id} className="rounded-lg border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <Link href={`/properties/${property.id}`} className="font-medium hover:underline">{property.title}</Link>
                  <p className="text-sm text-gray-600">
                    {formatCurrency(property.price)} · {property.sub_city} · by {property.owner_name} ({property.owner_email})
                  </p>
                </div>
                <div className="flex gap-2">
                  <AdminActions id={property.id} action="approve_listing" label="Approve" variant="default" />
                  <AdminActions id={property.id} action="reject_listing" label="Reject" variant="destructive" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xl font-bold mb-3">Ad requests ({pendingAds.length})</h2>
        {pendingAds.length === 0 ? (
          <p className="text-gray-600 text-sm">No ad request is waiting.</p>
        ) : (
          <div className="space-y-3">
            {pendingAds.map((ad: any) => (
              <div key={ad.id} className="rounded-lg border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{ad.advertiser} — {ad.title}</p>
                  <p className="text-sm text-gray-600">{adTypeLabel(ad.ad_type)} · {ad.slot} · {formatCurrency(ad.price)} suggested</p>
                </div>
                <div className="flex gap-2">
                  <AdminActions id={ad.id} action="approve_ad" label="Approve" variant="default" />
                  <AdminActions id={ad.id} action="reject_ad" label="Reject" variant="destructive" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-xl font-bold mb-3">Users</h2>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">Name</th>
                <th className="p-3">Email</th>
                <th className="p-3">Role</th>
                <th className="p-3">Joined</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u: any) => (
                <tr key={u.id} className="border-t">
                  <td className="p-3">{u.full_name}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3 capitalize">{u.role}</td>
                  <td className="p-3">{new Date(u.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold mb-3">All ad campaigns</h2>
        <div className="space-y-2">
          {data.ads.map((ad: any) => (
            <div key={ad.id} className="rounded-lg border p-3 flex items-center justify-between gap-3 text-sm">
              <span>{ad.advertiser} — {ad.title}</span>
              <span className="text-gray-600">{adTypeLabel(ad.ad_type)} · <span className="capitalize">{ad.slot}</span> · {ad.status}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
