import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { adminOverview, listLogs } from '@/lib/db';
import { logActivity } from '@/lib/activity';
import { AdminActions } from '@/components/admin/admin-actions';
import { AdminSection } from '@/components/admin/admin-section';
import { RsReviewEmail } from '@/components/admin/rs-review-email';
import { RsDeleteAccount } from '@/components/admin/rs-delete';
import { RejectWithReason } from '@/components/admin/reject-reason';
import { formatCurrency } from '@/lib/utils/format';
import { adTypeLabel } from '@/lib/utils/ads';

const SYSTEM_ACTION_STYLE: Record<string, string> = {
  create: 'border-green-200 bg-green-50 text-green-700',
  read: 'border-blue-200 bg-blue-50 text-blue-700',
  update: 'border-amber-200 bg-amber-50 text-amber-700',
  delete: 'border-red-200 bg-red-50 text-red-700',
  email: 'border-purple-200 bg-purple-50 text-purple-700',
  login: 'border-gray-200 bg-gray-50 text-gray-700',
  logout: 'border-gray-200 bg-gray-50 text-gray-700',
};

const SERVER_LEVEL_STYLE: Record<string, string> = {
  info: 'border-gray-200 bg-gray-50 text-gray-700',
  warn: 'border-amber-200 bg-amber-50 text-amber-700',
  error: 'border-red-200 bg-red-50 text-red-700',
};

function LogList({ entries, empty, server }: { entries: any[]; empty: string; server?: boolean }) {
  if (entries.length === 0) return <p className="text-gray-600 text-sm">{empty}</p>;
  return (
    <ol className="max-h-96 space-y-2 overflow-auto pr-1">
      {entries.map((entry) => {
        const style = server
          ? SERVER_LEVEL_STYLE[entry.level] || SERVER_LEVEL_STYLE.info
          : SYSTEM_ACTION_STYLE[entry.action] || 'border-gray-200 bg-gray-50 text-gray-700';
        return (
          <li key={entry.id} className="rounded-md border bg-gray-50 p-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs text-gray-500">{entry.created_at} UTC</span>
              <span className={`rounded-full border px-1.5 py-0.5 text-[11px] font-medium uppercase ${style}`}>
                {server ? entry.level : entry.action}
              </span>
              <span className="font-medium">{entry.summary}</span>
            </div>
            {(entry.actor_name || entry.entity) && (
              <p className="mt-0.5 text-xs text-gray-600">
                {entry.actor_name ? `${entry.actor_name}${entry.actor_role ? ` (${entry.actor_role})` : ''}` : 'Server'}
                {entry.entity ? ` · ${entry.entity}` : ''}
              </p>
            )}
            {entry.detail && <p className="mt-0.5 break-words text-xs text-gray-600">{entry.detail}</p>}
          </li>
        );
      })}
    </ol>
  );
}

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
  const serverLogs = listLogs('server', 50);
  const systemLogs = listLogs('system', 50);

  logActivity(user, { action: 'read', entity: 'admin_panel', summary: 'Opened the admin panel' });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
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

      <AdminSection
        title="Real Estate (RS) accounts"
        badge={`${pendingRs.length} waiting for approval`}
        defaultOpen
      >
        {rsAccounts.length === 0 ? (
          <p className="text-gray-600 text-sm">No Real Estate (RS) account yet.</p>
        ) : (
          <div className="space-y-3">
            {rsAccounts.map((acc: any) => {
              const status = acc.rs_status || 'pending';
              const company = acc.agency || acc.full_name;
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
                      {company}{' '}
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
                  <div className="flex flex-col gap-2 shrink-0 lg:max-w-xs w-full lg:w-auto">
                    <div className="flex flex-wrap gap-2">
                      {status !== 'approved' && (
                        <>
                          <AdminActions id={acc.id} action="approve_rs" label="Approve" variant="default" />
                          <RejectWithReason id={acc.id} action="reject_rs" entity="RS account" name={company} />
                        </>
                      )}
                      <RsDeleteAccount id={acc.id} company={company} approved={status === 'approved'} />
                    </div>
                    <RsReviewEmail id={acc.id} company={company} email={acc.email} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminSection>

      <AdminSection title="Listings waiting for review" badge={data.pending.length} defaultOpen={data.pending.length > 0}>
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
                  <RejectWithReason id={property.id} action="reject_listing" entity="listing" name={property.title} />
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminSection>

      <AdminSection title="Ad requests" badge={pendingAds.length} defaultOpen={pendingAds.length > 0}>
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
      </AdminSection>

      <AdminSection title="Users" badge={data.users.length} defaultOpen={false}>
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
      </AdminSection>

      <AdminSection title="All ad campaigns" badge={data.ads.length} defaultOpen={false}>
        <div className="space-y-2">
          {data.ads.map((ad: any) => (
            <div key={ad.id} className="rounded-lg border p-3 flex items-center justify-between gap-3 text-sm">
              <span>{ad.advertiser} — {ad.title}</span>
              <span className="text-gray-600">{adTypeLabel(ad.ad_type)} · <span className="capitalize">{ad.slot}</span> · {ad.status}</span>
            </div>
          ))}
        </div>
      </AdminSection>

      <section className="rounded-lg border bg-gray-50 p-4 space-y-3">
        <div>
          <h2 className="text-xl font-bold">Server &amp; System logs</h2>
          <p className="text-sm text-gray-600">
            Server logs show server events: start-up, payments, emails and errors. System logs show create, read,
            update and delete activity on the platform, newest first.
          </p>
        </div>
        <AdminSection title="Server logs" badge={`${serverLogs.length} latest`}>
          <LogList entries={serverLogs} empty="No server event yet." server />
        </AdminSection>
        <AdminSection title="System logs" badge={`${systemLogs.length} latest`}>
          <LogList entries={systemLogs} empty="No activity yet." />
        </AdminSection>
      </section>
    </div>
  );
}
