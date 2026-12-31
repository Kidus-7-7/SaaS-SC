import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';
import { getDictionary, isLang } from '@/lib/i18n';
import { listProperties, listAdsForUser, listNotifications } from '@/lib/db';
import { chapaConfigured } from '@/lib/chapa';
import { ListingActions } from '@/components/property/listing-actions';
import { RsMetricsBox } from '@/components/rs/metrics-box';
import { RsProfileForm } from '@/components/rs/profile-form';
import { RsBrandUpload } from '@/components/rs/brand-upload';
import { RsAdBookingForm, AdPayButton } from '@/components/rs/ad-booking';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils/format';

const STATUS_CLASS: Record<string, string> = {
  available: 'border-green-200 bg-green-50 text-green-700',
  pending: 'border-amber-200 bg-amber-50 text-amber-700',
  rejected: 'border-red-200 bg-red-50 text-red-700',
  sold: 'border-gray-200 bg-gray-100 text-gray-700',
  rented: 'border-gray-200 bg-gray-100 text-gray-700',
};

const AD_STATUS_CLASS: Record<string, string> = {
  pending_payment: 'border-amber-200 bg-amber-50 text-amber-700',
  payment_failed: 'border-red-200 bg-red-50 text-red-700',
  pending: 'border-amber-200 bg-amber-50 text-amber-700',
  active: 'border-green-200 bg-green-50 text-green-700',
  rejected: 'border-red-200 bg-red-50 text-red-700',
  expired: 'border-gray-200 bg-gray-100 text-gray-700',
};

export default async function RsDashboardPage({ searchParams }: { searchParams: Promise<{ submitted?: string; ad_payment?: string }> }) {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const dict = getDictionary(lang as 'en' | 'am');
  const t = dict.rsDashboard;
  const ta = dict.rsAdBooking;
  if (!user) redirect('/login');
  if (user.role !== 'rs') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{t.title}</h1>
        <p className="text-gray-600 mt-2">{t.onlyForRs}</p>
        <Link href="/dashboard" className="inline-block mt-4"><Button variant="outline">{t.backToDashboard}</Button></Link>
      </div>
    );
  }

  const sp = await searchParams;
  const rs = user as typeof user & {
    rs_reject_reason?: string | null;
    agency?: string | null; bio?: string | null; license_number?: string | null; website?: string | null;
    logo_url?: string | null; cover_url?: string | null;
    certificate_no?: string | null; certificate_issuer?: string | null; certificate_url?: string | null;
    total_sites?: number | null; completed_sales?: number | null; developing_sites?: number | null;
  };

  const listings = Array.from(
    new Map([...listProperties({ ownerId: user.id, status: 'all' }), ...listProperties({ agentId: user.id, status: 'all' })]
      .map((p: any) => [p.id, p])).values(),
  ) as any[];
  const active = listings.filter((p) => p.status === 'available').length;
  const pending = listings.filter((p) => p.status === 'pending').length;
  const approved = user.rs_status === 'approved';
  const myAds = listAdsForUser(user.id);
  const notices = listNotifications(user.id, 10);
  const chapaReady = chapaConfigured();

  const STATUS_TEXT: Record<string, string> = {
    available: t.statusLive,
    pending: t.statusWaiting,
    rejected: t.statusNotApproved,
    sold: t.statusSold,
    rented: t.statusRented,
  };
  const AD_STATUS_TEXT: Record<string, string> = {
    pending_payment: t.adWaitingPayment,
    payment_failed: t.adPaymentFailed,
    pending: t.adWaitingReview,
    active: t.adLive,
    rejected: t.adNotApproved,
    expired: t.adExpired,
  };
  const NOTICE_KIND: Record<string, string> = {
    rs_status: t.noticeKindAccount,
    listing_status: t.noticeKindListing,
    ad_status: t.noticeKindAd,
    payment: t.noticeKindPayment,
    message: t.noticeKindMessage,
    inquiry: t.noticeKindMessage,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          {rs.logo_url && (
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border bg-white">
              <Image src={rs.logo_url} alt={`${rs.agency || user.full_name} logo`} fill unoptimized={/^https?:\/\//.test(rs.logo_url)} className="object-contain p-1.5" />
            </div>
          )}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.rsAccount}</p>
            <h1 className="text-3xl font-bold mt-1">{rs.agency || user.full_name}</h1>
            <p className="text-gray-600 mt-1">{user.full_name} · {user.email}</p>
            {rs.website && (
              <a href={rs.website} target="_blank" rel="noreferrer" className="text-sm text-primary underline">
                {rs.website.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {approved && <Link href="/sell"><Button>{t.addListing}</Button></Link>}
          {approved && <Link href={`/agents/${user.id}`}><Button variant="outline">{t.publicProfile}</Button></Link>}
        </div>
      </div>

      {!approved && (
        <div
          className={`rounded-md border p-4 text-sm ${
            user.rs_status === 'rejected'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
          data-testid="rs-approval-banner"
        >
          <p className="font-semibold">
            {user.rs_status === 'rejected' ? t.notApprovedTitle : t.pendingTitle}
          </p>
          {user.rs_status === 'rejected' ? (
            <>
              {rs.rs_reject_reason && (
                <p className="mt-1">
                  <span className="font-medium">{t.rejectReasonLabel}</span> {rs.rs_reject_reason}
                </p>
              )}
              <p className="mt-1">
                {t.rejectedBody}
              </p>
            </>
          ) : (
            <p className="mt-1">
              {t.pendingBody}
            </p>
          )}
        </div>
      )}

      {sp.submitted && (
        <div className="rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          {t.submittedMsg}
        </div>
      )}
      {sp.ad_payment === 'success' && (
        <div className="rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          {t.paymentSuccess}
        </div>
      )}
      {sp.ad_payment === 'failed' && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {t.paymentFailed}
        </div>
      )}

      {notices.length > 0 && (
        <section data-testid="rs-notices">
          <h2 className="text-2xl font-bold mb-1">{t.notices}</h2>
          <p className="text-sm text-gray-600 mb-4">{t.noticesSubtitle}</p>
          <div className="space-y-2">
            {notices.map((notice: any) => (
              <div key={notice.id} className="rounded-lg border bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-medium">{notice.subject}</p>
                  <span className="text-xs text-gray-400 whitespace-nowrap">{String(notice.created_at).slice(0, 16)}</span>
                </div>
                <p className="text-sm text-gray-600 whitespace-pre-line mt-1">{notice.body}</p>
                <span className="mt-2 inline-block rounded-full border px-2.5 py-0.5 text-xs text-gray-600">
                  {NOTICE_KIND[String(notice.kind)] || t.notices}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-8">
          <section>
            <h2 className="text-2xl font-bold mb-1">{t.yourAdsAndListings}</h2>
            <p className="text-sm text-gray-600 mb-4">
              {listings.length === 0
                ? t.noAdYet
                : t.totalLiveWaiting.replace('{total}', String(listings.length)).replace('{active}', String(active)).replace('{pending}', String(pending))}
            </p>
            {listings.length === 0 ? (
              <div className="rounded-lg border p-10 text-center">
                <p className="font-medium">{t.noListingYet}</p>
                {approved ? (
                  <>
                    <p className="text-gray-600 mt-1">{t.addFirstProperty}</p>
                    <Link href="/sell" className="inline-block mt-4"><Button>{t.listProperty}</Button></Link>
                  </>
                ) : (
                  <p className="text-gray-600 mt-1">{t.canAddAfterApproval}</p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {listings.map((property) => {
                  const badge = {
                    text: STATUS_TEXT[property.status] || property.status,
                    className: STATUS_CLASS[property.status] || 'border-gray-200 bg-gray-100 text-gray-700',
                  };
                  return (
                    <div key={property.id} className="rounded-lg border p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link href={`/properties/${property.id}`} className="font-medium hover:underline">
                            {property.title}
                          </Link>
                          <p className="text-sm text-gray-600">
                            {formatCurrency(property.price)} · {property.sub_city || t.noSubCity} · {property.property_type} · {property.listing_type === 'rent' ? t.forRent : t.forSale}
                          </p>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                          {badge.text}
                        </span>
                      </div>
                      {property.status === 'rejected' && (
                        <div
                          className="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900"
                          data-testid="rs-listing-reject-reason"
                          role="alert"
                        >
                          <span className="font-semibold">{t.notApproved}</span>{' '}
                          {property.reject_reason ? (
                            <>
                              <span className="font-medium">{t.rejectReasonAdmin}</span> {property.reject_reason}
                            </>
                          ) : (
                            t.notApprovedListing
                          )}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/dashboard/rs/listings/${property.id}`}>
                          <Button size="sm" variant="outline">{t.editDetails}</Button>
                        </Link>
                        <ListingActions propertyId={property.id} status={property.status} canPublish={false} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-2xl font-bold mb-1">{t.yourAdBookings}</h2>
            <p className="text-sm text-gray-600 mb-4">{t.adsGoLiveAfterPayment}</p>
            {myAds.length === 0 ? (
              <p className="text-sm text-gray-600">{t.noAdBookingYet}</p>
            ) : (
              <div className="space-y-3">
                {myAds.map((ad: any) => {
                  const badge = {
                    text: AD_STATUS_TEXT[ad.status] || ad.status,
                    className: AD_STATUS_CLASS[ad.status] || 'border-gray-200 bg-gray-100 text-gray-700',
                  };
                  const needsPayment = ad.status === 'pending_payment' || ad.status === 'payment_failed';
                  return (
                    <div key={ad.id} className="rounded-lg border p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium">{ad.title}</p>
                          <p className="text-sm text-gray-600">
                            {ad.advertiser} · {ta.adTypes[ad.ad_type as keyof typeof ta.adTypes] || ad.ad_type} · {ta.adSlots[ad.slot as keyof typeof ta.adSlots] || ad.slot} · {formatCurrency(Number(ad.price))} {ta.perMonth}
                          </p>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                          {badge.text}
                        </span>
                      </div>
                      {needsPayment && <AdPayButton adId={String(ad.id)} price={Number(ad.price)} />}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {approved && (
            <section className="rounded-lg border p-6">
              <h2 className="text-2xl font-bold mb-1">{t.bookAndPayAd}</h2>
              <p className="text-sm text-gray-600 mb-5">{t.bookAdSubtitle}</p>
              <RsAdBookingForm advertiser={rs.agency || user.full_name} paymentReady={chapaReady} />
            </section>
          )}

          <section className="rounded-lg border p-6">
            <h2 className="text-2xl font-bold mb-1">{t.companyProfile}</h2>
            <p className="text-sm text-gray-600 mb-5">
              {approved ? (
                <>{t.companyProfileSubtitleApproved} <Link href={`/agents/${user.id}`} className="underline">{rs.agency || t.companyProfile}</Link>.</>
              ) : (
                t.companyProfileSubtitleUnapproved
              )}
            </p>
            <div className="mb-6 pb-6 border-b">
              <h3 className="font-semibold mb-1">{t.logoAndCover}</h3>
              <p className="text-sm text-gray-600 mb-4">{t.logoSubtitle}</p>
              <RsBrandUpload
                initialLogo={rs.logo_url || ''}
                initialCover={rs.cover_url || ''}
                companyName={rs.agency || user.full_name}
              />
            </div>
            <RsProfileForm
              initial={{
                agency: rs.agency || '',
                bio: rs.bio || '',
                license_number: rs.license_number || '',
                certificate_no: rs.certificate_no || '',
                certificate_issuer: rs.certificate_issuer || '',
                website: rs.website || '',
                phone: user.phone || '',
                total_sites: Number(rs.total_sites || 0),
                completed_sales: Number(rs.completed_sales || 0),
                developing_sites: Number(rs.developing_sites || 0),
              }}
            />
          </section>
        </div>

        <div className="space-y-4">
          <RsMetricsBox
            active={active}
            total={Number(rs.total_sites || 0)}
            completed={Number(rs.completed_sales || 0)}
            developing={Number(rs.developing_sites || 0)}
          />
          <div className="rounded-lg border p-4 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">{t.eligibilityPapers}</h2>
            <p className="mt-2 text-xs text-gray-600">
              {t.status}{' '}
              <span className="font-semibold capitalize">{user.rs_status === 'approved' ? t.statusApproved : user.rs_status === 'rejected' ? t.statusRejected : t.statusPending}</span>
            </p>
            <dl className="mt-3 space-y-1.5 text-gray-700">
              <div><dt className="inline text-gray-500">{t.license} </dt><dd className="inline">{rs.license_number || t.notGiven}</dd></div>
              <div><dt className="inline text-gray-500">{t.certificate} </dt><dd className="inline">{rs.certificate_no || t.notGiven}</dd></div>
              <div><dt className="inline text-gray-500">{t.issuedBy} </dt><dd className="inline">{rs.certificate_issuer || t.notGiven}</dd></div>
            </dl>
            {rs.certificate_url && (
              <a href={rs.certificate_url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-medium underline">
                {t.openCertificateFile}
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
