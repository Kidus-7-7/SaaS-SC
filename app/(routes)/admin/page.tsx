import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSessionUser, isSuperAdmin } from '@/lib/auth';
import { adminOverview, listLogs } from '@/lib/db';
import { isLang } from '@/lib/i18n';
import { cachedDictionary } from '@/lib/ops/cache';
import { logActivity } from '@/lib/activity';
import { AdminSection } from '@/components/admin/admin-section';
import { formatCurrency } from '@/lib/utils/format';
import { adTypeLabel } from '@/lib/utils/ads';
import { OpsCenter } from '@/components/admin/ops-center';
import { UsersPanel } from '@/components/admin/users-panel';
import { RsAccountsPanel, PendingListingsPanel, PendingAdsPanel } from '@/components/admin/moderation-panels';

const SYSTEM_ACTION_STYLE: Record<string, string> = {
  create: 'border-green-200 bg-green-50 text-green-700',
  read: 'border-blue-200 bg-blue-50 text-blue-700',
  update: 'border-amber-200 bg-amber-50 text-amber-700',
  delete: 'border-red-200 bg-red-50 text-red-700',
  email: 'border-purple-200 bg-purple-50 text-purple-700',
  login: 'border-gray-200 bg-gray-50 text-gray-700',
  logout: 'border-gray-200 bg-gray-50 text-gray-700',
};

/** Database rows can have a null prototype; client components need plain objects. */
function plain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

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
        <RsAccountsPanel accounts={plain(rsAccounts) as any} />
      </AdminSection>

      <AdminSection title={t.listingsWaiting} badge={data.pending.length} defaultOpen={data.pending.length > 0}>
        <PendingListingsPanel properties={plain(data.pending) as any} />
      </AdminSection>

      <AdminSection title={t.adRequests} badge={pendingAds.length} defaultOpen={pendingAds.length > 0}>
        <PendingAdsPanel ads={plain(pendingAds) as any} />
      </AdminSection>

      <AdminSection title={t.allUsers} badge={data.users.length} defaultOpen={false}>
        <UsersPanel users={plain(data.users) as any} domainBans={plain(data.domainBans || []) as any} />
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
