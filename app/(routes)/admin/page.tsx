import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSessionUser, isSuperAdmin } from '@/lib/auth';
import { adminOverview, listLogs } from '@/lib/db';
import { isLang } from '@/lib/i18n';
import { cachedDictionary } from '@/lib/ops/cache';
import { logActivity } from '@/lib/activity';
import { AdminActions } from '@/components/admin/admin-actions';
import { AdminSection } from '@/components/admin/admin-section';
import { RsReviewEmail } from '@/components/admin/rs-review-email';
import { RsDeleteAccount } from '@/components/admin/rs-delete';
import { RejectWithReason } from '@/components/admin/reject-reason';
import { formatCurrency } from '@/lib/utils/format';
import { adTypeLabel } from '@/lib/utils/ads';
import { OpsCenter } from '@/components/admin/ops-center';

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
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = cachedDictionary(lang as 'en' | 'am').admin;
  if (!user) redirect('/login');
  const superAdmin = isSuperAdmin(user);
  if (user.role !== 'admin') {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{t.adminOnly}</h1>
        <p className="text-gray-600 mt-2">{t.adminOnlySubtitle}</p>
        <Link href="/" className="underline mt-4 inline-block">{t.backToHome}</Link>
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
        <h1 className="flex flex-wrap items-center gap-2 text-3xl font-bold">
          {t.platformAdmin}
          {superAdmin && (
            <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">{t.ops.superAdminBadge}</span>
          )}
        </h1>
        <p className="text-gray-600 mt-1">{t.platformSubtitle}</p>
      </div>

      {superAdmin && <OpsCenter t={t.ops} />}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          [t.listings, data.counts.properties],
          [t.users, data.counts.users],
          [t.leads, data.counts.leads],
          [t.forumTopics, data.counts.topics],
          [t.revenue, formatCurrency(data.revenue)],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border p-4">
            <p className="text-sm text-gray-600">{label}</p>
            <p className="text-xl font-bold mt-1">{value as any}</p>
          </div>
        ))}
      </div>

      <AdminSection
        title={t.rsAccounts}
        badge={`${pendingRs.length} ${t.waitingForApproval}`}
        defaultOpen
      >
        {rsAccounts.length === 0 ? (
          <p className="text-gray-600 text-sm">{t.noRsAccountYet}</p>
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
                      {t.license} {acc.license_number || t.notGiven} · {t.certificate} {acc.certificate_no || t.notGiven} · {t.issuedBy} {acc.certificate_issuer || t.notGiven}
                    </p>
                    <p className="text-gray-600 break-all">
                      {t.website}{' '}
                      {acc.website ? (
                        <a href={acc.website} target="_blank" rel="noreferrer" className="font-medium underline">{acc.website}</a>
                      ) : t.notGiven}
                    </p>
                    <p className="text-gray-600">
                      {t.totalSites} {acc.total_sites} · {t.activeSites} {acc.active_sites} · {t.completedSales} {acc.completed_sales} · {t.developingSites} {acc.developing_sites}
                    </p>
                    {acc.certificate_url && (
                      <a href={acc.certificate_url} target="_blank" rel="noreferrer" className="inline-block font-medium underline">
                        {t.openCertificateFile}
                      </a>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 shrink-0 lg:max-w-xs w-full lg:w-auto">
                    <div className="flex flex-wrap gap-2">
                      {status !== 'approved' && (
                        <>
                          <AdminActions id={acc.id} action="approve_rs" label={t.approve} variant="default" />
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

      <AdminSection title={t.listingsWaiting} badge={data.pending.length} defaultOpen={data.pending.length > 0}>
        {data.pending.length === 0 ? (
          <p className="text-gray-600 text-sm">{t.nothingWaiting}</p>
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
                  <AdminActions id={property.id} action="approve_listing" label={t.approve} variant="default" />
                  <RejectWithReason id={property.id} action="reject_listing" entity="listing" name={property.title} />
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminSection>

      <AdminSection title={t.adRequests} badge={pendingAds.length} defaultOpen={pendingAds.length > 0}>
        {pendingAds.length === 0 ? (
          <p className="text-gray-600 text-sm">{t.noAdRequestWaiting}</p>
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
                        {needsPayment ? t.notPaidYet : t.paidByRs}
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {!needsPayment && <AdminActions id={ad.id} action="approve_ad" label={t.approve} variant="default" />}
                    <AdminActions id={ad.id} action="reject_ad" label={t.reject} variant="destructive" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminSection>

      <AdminSection title={t.allUsers} badge={data.users.length} defaultOpen={false}>
        <div className="overflow-x-auto rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-left">
              <tr>
                <th className="p-3">{t.name}</th>
                <th className="p-3">{t.email}</th>
                <th className="p-3">{t.role}</th>
                <th className="p-3">{t.joined}</th>
              </tr>
            </thead>
            <tbody>
              {data.users.map((u: any) => (
                <tr key={u.id} className="border-t">
                  <td className="p-3">{u.full_name}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3 capitalize">{u.role === 'rs' ? `${t.rsCompanyStatus} (${u.rs_status || 'pending'})` : u.role}</td>
                  <td className="p-3">{new Date(u.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AdminSection>

      <AdminSection title={t.allAdCampaigns} badge={data.ads.length} defaultOpen={false}>
        <div className="space-y-2">
          {data.ads.map((ad: any) => (
            <div key={ad.id} className="rounded-lg border p-3 flex items-center justify-between gap-3 text-sm">
              <span>{ad.advertiser} — {ad.title}</span>
              <span className="text-gray-600">{adTypeLabel(ad.ad_type)} · <span className="capitalize">{ad.slot}</span> · {ad.status}{Number(ad.shown_days) > 0 ? ` · ${t.adShownDays} ${ad.days_shown}/${ad.shown_days}` : ''}</span>
            </div>
          ))}
        </div>
      </AdminSection>

      <section className="rounded-lg border bg-gray-50 p-4 space-y-3">
        <div>
          <h2 className="text-xl font-bold">{t.serverAndSystemLogs}</h2>
          <p className="text-sm text-gray-600">
            {t.logsSubtitle}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href="/api/admin/logs?kind=server&download=csv"
              className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100"
            >
              {t.downloadServerLog}
            </a>
            <a
              href="/api/admin/logs?kind=system&download=csv"
              className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-100"
            >
              {t.downloadSystemLog}
            </a>
          </div>
        </div>
        <AdminSection title={t.serverLogs} badge={`${serverLogs.length} latest`}>
          <LogList entries={serverLogs} empty={t.noServerEvent} server />
        </AdminSection>
        <AdminSection title={t.systemLogs} badge={`${systemLogs.length} latest`}>
          <LogList entries={systemLogs} empty={t.noActivity} />
        </AdminSection>
      </section>
    </div>
  );
}
