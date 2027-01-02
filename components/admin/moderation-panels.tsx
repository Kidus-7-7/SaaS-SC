'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { useT } from '@/components/language-provider';
import { AdminActions } from '@/components/admin/admin-actions';
import { RejectWithReason } from '@/components/admin/reject-reason';
import { RsDeleteAccount } from '@/components/admin/rs-delete';
import { RsReviewEmail } from '@/components/admin/rs-review-email';
import { exportRows } from '@/lib/admin-export';
import { formatCurrency } from '@/lib/utils/format';
import { adTypeLabel } from '@/lib/utils/ads';

type ToolbarProps = {
  query: string;
  onQuery: (value: string) => void;
  placeholder: string;
  onCsv: () => void;
  onJson: () => void;
  showing: number;
  total: number;
  children?: ReactNode;
};

function Toolbar({ query, onQuery, placeholder, onCsv, onJson, showing, total, children }: ToolbarProps) {
  const m = useT().admin.modTools;
  return (
    <div className="mb-3 flex flex-wrap items-end gap-2">
      <label className="min-w-[220px] flex-1 text-sm">
        <span className="text-xs font-medium text-gray-700">{m.searchLabel}</span>
        <input
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={placeholder}
          className="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
        />
      </label>
      {children}
      <button type="button" onClick={onCsv} className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50">{m.exportCsv}</button>
      <button type="button" onClick={onJson} className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50">{m.exportJson}</button>
      <span className="text-xs text-gray-600">{m.showing}: {showing} {m.of} {total}</span>
    </div>
  );
}

export type RsAccountRow = {
  id: string;
  email: string;
  full_name: string;
  phone?: string | null;
  agency?: string | null;
  bio?: string | null;
  license_number?: string | null;
  website?: string | null;
  certificate_no?: string | null;
  certificate_issuer?: string | null;
  certificate_url?: string | null;
  total_sites?: number | null;
  active_sites?: number | null;
  completed_sales?: number | null;
  developing_sites?: number | null;
  rs_status?: string | null;
  created_at: string;
};

export function RsAccountsPanel({ accounts }: { accounts: RsAccountRow[] }) {
  const t = useT().admin;
  const m = t.modTools;
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');

  const statusLabel = (value: string) => (value === 'approved' ? m.statusApproved : value === 'rejected' ? m.statusRejected : m.statusPending);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return accounts.filter((acc) => {
      const st = acc.rs_status || 'pending';
      if (status !== 'all' && st !== status) return false;
      if (!q) return true;
      return [acc.agency, acc.full_name, acc.email, acc.phone, acc.license_number, acc.certificate_no]
        .some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [accounts, query, status]);

  const exportList = (format: 'csv' | 'json') => {
    exportRows(
      format,
      'rs-accounts',
      [
        { key: 'company', label: 'Company' },
        { key: 'full_name', label: 'Contact name' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Phone' },
        { key: 'status', label: 'Status' },
        { key: 'license', label: 'License' },
        { key: 'certificate', label: 'Certificate' },
        { key: 'website', label: 'Website' },
        { key: 'total_sites', label: 'Total sites' },
        { key: 'active_sites', label: 'Sites with active ads' },
        { key: 'completed_sales', label: 'Completed sales' },
        { key: 'developing_sites', label: 'Under development' },
        { key: 'joined', label: 'Joined' },
      ],
      filtered.map((acc) => ({
        company: acc.agency || acc.full_name,
        full_name: acc.full_name,
        email: acc.email,
        phone: acc.phone || '',
        status: acc.rs_status || 'pending',
        license: acc.license_number || '',
        certificate: acc.certificate_no || '',
        website: acc.website || '',
        total_sites: acc.total_sites ?? 0,
        active_sites: acc.active_sites ?? 0,
        completed_sales: acc.completed_sales ?? 0,
        developing_sites: acc.developing_sites ?? 0,
        joined: acc.created_at,
      })),
    );
  };

  if (accounts.length === 0) return <p className="text-gray-600 text-sm">{t.noRsAccountYet}</p>;

  return (
    <div>
      <Toolbar
        query={query}
        onQuery={setQuery}
        placeholder={m.searchRsPlaceholder}
        onCsv={() => exportList('csv')}
        onJson={() => exportList('json')}
        showing={filtered.length}
        total={accounts.length}
      >
        <label className="text-sm">
          <span className="text-xs font-medium text-gray-700">{t.role}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm">
            <option value="all">{m.allStatuses}</option>
            <option value="pending">{m.statusPending}</option>
            <option value="approved">{m.statusApproved}</option>
            <option value="rejected">{m.statusRejected}</option>
          </select>
        </label>
      </Toolbar>

      {filtered.length === 0 ? (
        <p className="text-gray-600 text-sm">{m.noMatch}</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((acc) => {
            const st = acc.rs_status || 'pending';
            const company = acc.agency || acc.full_name;
            const badge =
              st === 'approved'
                ? 'border-green-200 bg-green-50 text-green-700'
                : st === 'rejected'
                  ? 'border-red-200 bg-red-50 text-red-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700';
            return (
              <div key={acc.id} className="rounded-lg border p-4 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="text-sm space-y-1 min-w-0">
                  <p className="font-medium text-base">
                    {company}{' '}
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${badge}`}>{st}</span>
                  </p>
                  <p className="text-gray-600 break-words">{acc.full_name} · {acc.email} · {acc.phone || 'no phone'}</p>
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
                    {st !== 'approved' && (
                      <>
                        <AdminActions id={acc.id} action="approve_rs" label={t.approve} variant="default" />
                        <RejectWithReason id={acc.id} action="reject_rs" entity="RS account" name={company} />
                      </>
                    )}
                    <RsDeleteAccount id={acc.id} company={company} approved={st === 'approved'} />
                  </div>
                  <RsReviewEmail id={acc.id} company={company} email={acc.email} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export type PendingListingRow = {
  id: string;
  title: string;
  price: number;
  sub_city?: string | null;
  owner_name?: string | null;
  owner_email?: string | null;
  created_at?: string | null;
};

export function PendingListingsPanel({ properties }: { properties: PendingListingRow[] }) {
  const t = useT().admin;
  const m = t.modTools;
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter((p) => [p.title, p.owner_name, p.owner_email, p.sub_city]
      .some((v) => String(v || '').toLowerCase().includes(q)));
  }, [properties, query]);

  const exportList = (format: 'csv' | 'json') => {
    exportRows(
      format,
      'pending-listings',
      [
        { key: 'title', label: 'Title' },
        { key: 'price', label: 'Price' },
        { key: 'sub_city', label: 'Area' },
        { key: 'owner_name', label: 'Owner' },
        { key: 'owner_email', label: 'Owner email' },
        { key: 'created_at', label: 'Submitted' },
      ],
      filtered.map((p) => ({
        title: p.title,
        price: p.price,
        sub_city: p.sub_city || '',
        owner_name: p.owner_name || '',
        owner_email: p.owner_email || '',
        created_at: p.created_at || '',
      })),
    );
  };

  if (properties.length === 0) return <p className="text-gray-600 text-sm">{t.nothingWaiting}</p>;

  return (
    <div>
      <Toolbar
        query={query}
        onQuery={setQuery}
        placeholder={m.searchListingsPlaceholder}
        onCsv={() => exportList('csv')}
        onJson={() => exportList('json')}
        showing={filtered.length}
        total={properties.length}
      />
      {filtered.length === 0 ? (
        <p className="text-gray-600 text-sm">{m.noMatch}</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((property) => (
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
    </div>
  );
}

export type PendingAdRow = {
  id: string;
  advertiser: string;
  title: string;
  ad_type?: string | null;
  slot: string;
  price?: number | null;
  owner_role?: string | null;
  paid_count?: number | null;
  link_url?: string | null;
  status?: string | null;
};

export function PendingAdsPanel({ ads }: { ads: PendingAdRow[] }) {
  const t = useT().admin;
  const m = t.modTools;
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ads;
    return ads.filter((ad) => [ad.advertiser, ad.title, ad.slot, ad.ad_type]
      .some((v) => String(v || '').toLowerCase().includes(q)));
  }, [ads, query]);

  const exportList = (format: 'csv' | 'json') => {
    exportRows(
      format,
      'pending-ads',
      [
        { key: 'advertiser', label: 'Advertiser' },
        { key: 'title', label: 'Title' },
        { key: 'ad_type', label: 'Ad type' },
        { key: 'slot', label: 'Slot' },
        { key: 'price', label: 'Price' },
        { key: 'payment', label: 'Payment' },
      ],
      filtered.map((ad) => {
        const needsPayment = ad.owner_role === 'rs' && Number(ad.paid_count || 0) === 0;
        return {
          advertiser: ad.advertiser,
          title: ad.title,
          ad_type: adTypeLabel(String(ad.ad_type || 'banner')),
          slot: ad.slot,
          price: ad.price ?? 0,
          payment: needsPayment ? 'Not paid' : 'Paid',
        };
      }),
    );
  };

  if (ads.length === 0) return <p className="text-gray-600 text-sm">{t.noAdRequestWaiting}</p>;

  return (
    <div>
      <Toolbar
        query={query}
        onQuery={setQuery}
        placeholder={m.searchAdsPlaceholder}
        onCsv={() => exportList('csv')}
        onJson={() => exportList('json')}
        showing={filtered.length}
        total={ads.length}
      />
      {filtered.length === 0 ? (
        <p className="text-gray-600 text-sm">{m.noMatch}</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((ad) => {
            const needsPayment = ad.owner_role === 'rs' && Number(ad.paid_count || 0) === 0;
            return (
              <div key={ad.id} className="rounded-lg border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{ad.advertiser} — {ad.title}</p>
                  <p className="text-sm text-gray-600">{adTypeLabel(String(ad.ad_type || 'banner'))} · {ad.slot} · {formatCurrency(Number(ad.price || 0))} / month</p>
                  {ad.owner_role === 'rs' && (
                    <p className={`text-xs mt-1 font-medium ${needsPayment ? 'text-amber-700' : 'text-green-700'}`}>
                      {needsPayment ? t.notPaidYet : t.paidByRs}
                    </p>
                  )}
                  {ad.link_url && (
                    <p className="text-xs text-gray-600 mt-1 break-all">
                      {t.websiteLabel}:{' '}
                      <a href={String(ad.link_url)} target="_blank" rel="noopener noreferrer" className="underline">{String(ad.link_url)}</a>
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
    </div>
  );
}
