import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { listProperties, listAdsForUser, listNotifications } from '@/lib/db';
import { chapaConfigured } from '@/lib/chapa';
import { ListingActions } from '@/components/property/listing-actions';
import { RsMetricsBox } from '@/components/rs/metrics-box';
import { RsProfileForm } from '@/components/rs/profile-form';
import { RsBrandUpload } from '@/components/rs/brand-upload';
import { RsAdBookingForm, AdPayButton } from '@/components/rs/ad-booking';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils/format';
import { adSlotLabel, adTypeLabel } from '@/lib/utils/ads';

const STATUS_LABEL: Record<string, { text: string; className: string }> = {
  available: { text: 'Live', className: 'border-green-200 bg-green-50 text-green-700' },
  pending: { text: 'Waiting for review', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  rejected: { text: 'Not approved', className: 'border-red-200 bg-red-50 text-red-700' },
  sold: { text: 'Sold', className: 'border-gray-200 bg-gray-100 text-gray-700' },
  rented: { text: 'Rented', className: 'border-gray-200 bg-gray-100 text-gray-700' },
};

const AD_STATUS_LABEL: Record<string, { text: string; className: string }> = {
  pending_payment: { text: 'Waiting for payment', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  payment_failed: { text: 'Payment failed', className: 'border-red-200 bg-red-50 text-red-700' },
  pending: { text: 'Waiting for review', className: 'border-amber-200 bg-amber-50 text-amber-700' },
  active: { text: 'Live', className: 'border-green-200 bg-green-50 text-green-700' },
  rejected: { text: 'Not approved', className: 'border-red-200 bg-red-50 text-red-700' },
};

const NOTICE_KIND: Record<string, string> = {
  rs_status: 'Account',
  listing_status: 'Listing',
  ad_status: 'Ad',
  payment: 'Payment',
  message: 'Message',
  inquiry: 'Message',
};

export default async function RsDashboardPage({ searchParams }: { searchParams: Promise<{ submitted?: string; ad_payment?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  if (user.role !== 'rs') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Real Estate (RS) dashboard</h1>
        <p className="text-gray-600 mt-2">This dashboard is only for Real Estate (RS) company accounts.</p>
        <Link href="/dashboard" className="inline-block mt-4"><Button variant="outline">Back to my dashboard</Button></Link>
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
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Real Estate (RS) account</p>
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
          {approved && <Link href="/sell"><Button>Add a listing</Button></Link>}
          {approved && <Link href={`/agents/${user.id}`}><Button variant="outline">Public profile</Button></Link>}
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
            {user.rs_status === 'rejected'
              ? 'Your RS account was not approved'
              : 'Your RS account is waiting for admin approval'}
          </p>
          {user.rs_status === 'rejected' ? (
            <>
              {rs.rs_reject_reason && (
                <p className="mt-1">
                  <span className="font-medium">Reason from the admin:</span> {rs.rs_reject_reason}
                </p>
              )}
              <p className="mt-1">
                An admin did not approve your Real Estate (RS) account. You can fix your company profile and contact
                support@addisbalebet.com if you have questions.
              </p>
            </>
          ) : (
            <p className="mt-1">
              An admin will check your license papers and your company figures. After the approval you can add listings and book ads. You can fill in your company profile now.
            </p>
          )}
        </div>
      )}

      {sp.submitted && (
        <div className="rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          Your listing was submitted. Our team will review it. You can follow the status below.
        </div>
      )}
      {sp.ad_payment === 'success' && (
        <div className="rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          Payment received. Your ad is now waiting for admin review.
        </div>
      )}
      {sp.ad_payment === 'failed' && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          The payment did not complete. You were not charged. You can try again below.
        </div>
      )}

      {notices.length > 0 && (
        <section data-testid="rs-notices">
          <h2 className="text-2xl font-bold mb-1">Notices</h2>
          <p className="text-sm text-gray-600 mb-4">
            Updates about your account, your listings and your ads. We also send them to you by email.
          </p>
          <div className="space-y-2">
            {notices.map((notice: any) => (
              <div key={notice.id} className="rounded-lg border bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="font-medium">{notice.subject}</p>
                  <span className="text-xs text-gray-400 whitespace-nowrap">{String(notice.created_at).slice(0, 16)}</span>
                </div>
                <p className="text-sm text-gray-600 whitespace-pre-line mt-1">{notice.body}</p>
                <span className="mt-2 inline-block rounded-full border px-2.5 py-0.5 text-xs text-gray-600">
                  {NOTICE_KIND[String(notice.kind)] || 'Notice'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-8">
          <section>
            <h2 className="text-2xl font-bold mb-1">Your ads and listings</h2>
            <p className="text-sm text-gray-600 mb-4">
              {listings.length === 0
                ? 'You have no ad yet.'
                : `${listings.length} total · ${active} live · ${pending} waiting for review`}
            </p>
            {listings.length === 0 ? (
              <div className="rounded-lg border p-10 text-center">
                <p className="font-medium">You have no listing yet.</p>
                {approved ? (
                  <>
                    <p className="text-gray-600 mt-1">Add your first property to reach buyers across Ethiopia.</p>
                    <Link href="/sell" className="inline-block mt-4"><Button>List a property</Button></Link>
                  </>
                ) : (
                  <p className="text-gray-600 mt-1">You can add listings after an admin approves your account.</p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {listings.map((property) => {
                  const badge = STATUS_LABEL[property.status] || {
                    text: property.status, className: 'border-gray-200 bg-gray-100 text-gray-700',
                  };
                  return (
                    <div key={property.id} className="rounded-lg border p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <Link href={`/properties/${property.id}`} className="font-medium hover:underline">
                            {property.title}
                          </Link>
                          <p className="text-sm text-gray-600">
                            {formatCurrency(property.price)} · {property.sub_city || 'No sub city'} · {property.property_type} for {property.listing_type === 'rent' ? 'rent' : 'sale'}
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
                          <span className="font-semibold">Not approved.</span>{' '}
                          {property.reject_reason ? (
                            <>
                              <span className="font-medium">Reason from the admin:</span> {property.reject_reason}
                            </>
                          ) : (
                            'An admin did not approve this listing.'
                          )}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Link href={`/dashboard/rs/listings/${property.id}`}>
                          <Button size="sm" variant="outline">Edit details</Button>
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
            <h2 className="text-2xl font-bold mb-1">Your ad bookings</h2>
            <p className="text-sm text-gray-600 mb-4">
              Ads you book and pay for here go live after the payment and after an admin checks them.
            </p>
            {myAds.length === 0 ? (
              <p className="text-sm text-gray-600">You have no ad booking yet.</p>
            ) : (
              <div className="space-y-3">
                {myAds.map((ad: any) => {
                  const badge = AD_STATUS_LABEL[ad.status] || {
                    text: ad.status, className: 'border-gray-200 bg-gray-100 text-gray-700',
                  };
                  const needsPayment = ad.status === 'pending_payment' || ad.status === 'payment_failed';
                  return (
                    <div key={ad.id} className="rounded-lg border p-4 flex flex-col gap-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-medium">{ad.title}</p>
                          <p className="text-sm text-gray-600">
                            {ad.advertiser} · {adTypeLabel(ad.ad_type)} · {adSlotLabel(ad.slot)} · {formatCurrency(Number(ad.price))} / month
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
              <h2 className="text-2xl font-bold mb-1">Book and pay for an ad</h2>
              <p className="text-sm text-gray-600 mb-5">
                Choose the place and the type of ad. You pay with Chapa (Telebirr, CBE Birr, M-Pesa or a card).
                After the payment the ad waits for admin review, then it goes live.
              </p>
              <RsAdBookingForm advertiser={rs.agency || user.full_name} paymentReady={chapaReady} />
            </section>
          )}

          <section className="rounded-lg border p-6">
            <h2 className="text-2xl font-bold mb-1">Company profile</h2>
            <p className="text-sm text-gray-600 mb-5">
              {approved ? (
                <>Buyers see this on your public profile page: <Link href={`/agents/${user.id}`} className="underline">{rs.agency || 'your company'}</Link>.</>
              ) : (
                'Your public profile page opens after an admin approves your account.'
              )}
            </p>
            <div className="mb-6 pb-6 border-b">
              <h3 className="font-semibold mb-1">Logo and cover photo</h3>
              <p className="text-sm text-gray-600 mb-4">
                Your logo shows next to your company name. Your cover photo shows at the top of your public profile and on
                the Agents page.
              </p>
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
            <h2 className="text-xs font-semibold uppercase tracking-wide text-gray-500">Eligibility papers</h2>
            <p className="mt-2 text-xs text-gray-600">
              Status:{' '}
              <span className="font-semibold capitalize">{user.rs_status || 'pending'}</span>
            </p>
            <dl className="mt-3 space-y-1.5 text-gray-700">
              <div><dt className="inline text-gray-500">License: </dt><dd className="inline">{rs.license_number || 'Not given'}</dd></div>
              <div><dt className="inline text-gray-500">Certificate: </dt><dd className="inline">{rs.certificate_no || 'Not given'}</dd></div>
              <div><dt className="inline text-gray-500">Issued by: </dt><dd className="inline">{rs.certificate_issuer || 'Not given'}</dd></div>
            </dl>
            {rs.certificate_url && (
              <a href={rs.certificate_url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-medium underline">
                Open certificate file
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
