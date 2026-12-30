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
  // Ad requests waiting for review. An RS booking that is not paid yet also shows here,
  // so the admin can see it and reject it, but it cannot be approved until the payment is done.
  const UNPAID_RS_AD = ['pending_payment', 'payment_failed'];
  const pendingAds = data.ads.filter(
    (ad: any) => ad.status === 'pending' || (ad.owner_role === 'rs' && UNPAID_RS_AD.includes(ad.status)),
  );
  const rsAccounts: any[] = data.rsAccounts || [];
  const pendingRs = rsAccounts.filter((acc) => (acc.rs_status || 'pending') === 'pending');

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
        <h2 className="text-xl font-bold mb-3">Real Estate (RS) accounts ({pendingRs.length} waiting for approval)</h2>
        {rsAccounts.length === 0 ? (
          <p className="text-gray-600 text-sm">No Real Estate (RS) account yet.</p>
        ) : (
          <div className="space-y-3">
            {rsAccounts.map((acc: any) => {
              const status = acc.rs_status || 'pending';
              const badge =
                status === 'approved'
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : status === 'rejected'
                    ? 'border-red-200 bg-red-50 text-red-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700';
              return (
                <div key={acc.id} className="rounded-lg border p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="text-sm space-y-1 min-w-0">
                    <p className="font-medium text-base">
                      {acc.agency || acc.full_name}{' '}
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${badge}`}>{status}</span>
                    </p>
                    <p className="text-gray-600">{acc.full_name} · {acc.email} · {acc.phone || 'no phone'}</p>
                    {acc.bio && <p className="text-gray-700 max-w-2xl">{acc.bio}</p>}
                    <p className="text-gray-600">
                      License {acc.license_number || 'not given'} · Certificate {acc.certificate_no || 'not given'} · issued by {acc.certificate_issuer || 'not given'}
                    </p>
                    <p className="text-gray-600 break-all">
                      Website{' '}
                      {acc.website ? (
                        <a href={acc.website} target="_blank" rel="noreferrer" className="font-medium underline">{acc.website}</a>
                      ) : 'not given'}
                    </p>
                    <p className="text-gray-600">
                      Total sites {acc.total_sites} · Sites with active ads {acc.active_sites} · Completed sales {acc.completed_sales} · Under development {acc.developing_sites}
                    </p>
                    {acc.certificate_url && (
                      <a href={acc.certificate_url} target="_blank" rel="noreferrer" className="inline-block font-medium underline">
                        Open certificate file
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {status !== 'approved' && (
                      <>
                        <AdminActions id={acc.id} action="approve_rs" label="Approve" variant="default" />
                        <AdminActions id={acc.id} action="reject_rs" label="Reject" variant="destructive" />
                      </>
                    )}
                    <AdminActions
                      id={acc.id}
                      action="delete_rs"
                      label="Delete"
                      variant="outline"
                      confirmText={`Delete the company account "${acc.agency || acc.full_name}" and all of its listings? This cannot be undone.`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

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
            {pendingAds.map((ad: any) => {
              const needsPayment = ad.owner_role === 'rs' && Number(ad.paid_count || 0) === 0;
              return (
                <div key={ad.id} className="rounded-lg border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{ad.advertiser} — {ad.title}</p>
                    <p className="text-sm text-gray-600">{adTypeLabel(ad.ad_type)} · {ad.slot} · {formatCurrency(ad.price)} / month</p>
                    {ad.owner_role === 'rs' && (
                      <p className={`text-xs mt-1 font-medium ${needsPayment ? 'text-amber-700' : 'text-green-700'}`}>
                        {needsPayment ? 'Not paid yet — the RS must pay before this ad can go live.' : 'Paid by the RS account.'}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {!needsPayment && <AdminActions id={ad.id} action="approve_ad" label="Approve" variant="default" />}
                    <AdminActions id={ad.id} action="reject_ad" label="Reject" variant="destructive" />
                  </div>
                </div>
              );
            })}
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
                  <td className="p-3 capitalize">{u.role === 'rs' ? `RS company (${u.rs_status || 'pending'})` : u.role}</td>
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
