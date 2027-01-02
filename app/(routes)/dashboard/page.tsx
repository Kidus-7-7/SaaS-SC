import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { getDictionary, isLang } from '@/lib/i18n';
import {
  listProperties,
  listInquiriesForUser,
  listSaved,
  listSavedSearches,
  listAlertsForUser,
  listNotifications,
  mySubscription,
} from '@/lib/db';
import { emailConfigured } from '@/lib/email';
import { SavedSearchList } from '@/components/property/saved-search-list';
import { AgentPhotoUpload } from '@/components/agent/photo-upload';
import { AgentProfileForm } from '@/components/agent/profile-form';
import { Button } from '@/components/ui/button';
import { ListingActions } from '@/components/property/listing-actions';
import { PropertyCard } from '@/components/property-card';
import { formatCurrency } from '@/lib/utils/format';

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ submitted?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').dashboard;

  const sp = await searchParams;
  // A Real Estate (RS) account has its own dashboard.
  if (user.role === 'rs') redirect(sp.submitted ? '/dashboard/rs?submitted=1' : '/dashboard/rs');
  const canPost = canPublishAds(user);
  const unique = Array.from(
    new Map(
      [...listProperties({ ownerId: user.id, status: 'all' }), ...listProperties({ agentId: user.id, status: 'all' })].map((p: any) => [p.id, p])
    ).values()
  );
  const inquiries = listInquiriesForUser(user.id);
  const saved = listSaved(user.id);
  const savedSearches = listSavedSearches(user.id);
  const alerts = listAlertsForUser(user.id, 10);
  const notices = listNotifications(user.id, 10);
  const subscription = mySubscription(user.id);
  const unread = inquiries.filter((i) => i.status === 'new').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t.hello} {user.full_name.split(' ')[0]}</h1>
          <p className="text-gray-600 mt-1 capitalize">{user.role} {t.accountSuffix} · {user.email}</p>
        </div>
        <div className="flex gap-2">
          {canPost && <Link href="/sell"><Button>{t.addListing}</Button></Link>}
          <Link href="/analytics"><Button variant="outline">{t.analytics}</Button></Link>
        </div>
      </div>

      {sp.submitted && (
        <div className="rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          {t.submittedMsg}
        </div>
      )}

      {user.role === 'agent' && (
        <section className="rounded-lg border p-5">
          <h2 className="text-2xl font-bold mb-1">{t.agentPhotoTitle}</h2>
          <p className="text-sm text-gray-600 mb-4">{t.agentPhotoSubtitle}</p>
          <AgentPhotoUpload initialPhoto={user.avatar_url || ''} name={user.full_name} />
        </section>
      )}

      {user.role === 'agent' && (
        <section className="rounded-lg border p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-2xl font-bold mb-1">{t.agentProfileTitle}</h2>
              <p className="text-sm text-gray-600">{t.agentProfileSubtitle}</p>
            </div>
            <Link href={`/agents/${user.id}`} className="text-sm font-medium underline shrink-0">
              {t.agentPublicProfile}
            </Link>
          </div>
          <AgentProfileForm
            initial={{
              full_name: user.full_name || '',
              phone: user.phone || '',
              agency: user.agency || '',
              license_number: user.license_number || '',
              bio: user.bio || '',
            }}
          />
        </section>
      )}

      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-lg border p-5">
          <p className="text-sm text-gray-600">{t.activeListings}</p>
          <p className="text-3xl font-bold mt-1">{unique.filter((p: any) => p.status === 'available').length}</p>
        </div>
        <div className="rounded-lg border p-5">
          <p className="text-sm text-gray-600">{t.messages}</p>
          <p className="text-3xl font-bold mt-1">{inquiries.length}</p>
          {unread > 0 && <p className="text-xs text-blue-700 mt-1">{unread} {t.newLead}</p>}
        </div>
        <div className="rounded-lg border p-5">
          <p className="text-sm text-gray-600">{t.plan}</p>
          <p className="text-3xl font-bold mt-1">{subscription ? subscription.plan_name : t.basic}</p>
          <p className="text-xs text-gray-500 mt-1">{t.allFeaturesOpen}</p>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">{t.myListings}</h2>
        {unique.length === 0 ? (
          <div className="rounded-lg border p-10 text-center">
            <p className="font-medium">{t.noListingYet}</p>
            {canPost ? (
              <>
                <p className="text-gray-600 mt-1">{t.addFirstProperty}</p>
                <Link href="/sell" className="inline-block mt-4"><Button>{t.listProperty}</Button></Link>
              </>
            ) : (
              <p className="text-gray-600 mt-1">
                {t.onlyRsCanPublish}
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {unique.map((property: any) => (
              <div key={property.id} className="rounded-lg border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0">
                  <Link href={`/properties/${property.id}`} className="font-medium hover:underline">{property.title}</Link>
                  <p className="text-sm text-gray-600">
                    {formatCurrency(property.price)} · {property.sub_city} · <span className="capitalize">{property.status}</span>
                  </p>
                </div>
                <ListingActions propertyId={property.id} status={property.status} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold">{t.messagesAndRequests}</h2>
          <Link href="/messages" className="text-sm font-medium underline">{t.openInbox}</Link>
        </div>
        {inquiries.length === 0 ? (
          <p className="text-gray-600">{t.noMessagesYet}</p>
        ) : (
          <div className="space-y-3">
            {inquiries.slice(0, 5).map((inquiry: any) => (
              <Link key={inquiry.id} href={`/messages?c=${inquiry.id}`} className="block rounded-lg border p-4 hover:bg-gray-50">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="font-medium">{inquiry.property_title}</p>
                    <p className="text-sm text-gray-600 line-clamp-1">{inquiry.message}</p>
                  </div>
                  <span className="text-xs text-gray-500 capitalize shrink-0">{inquiry.kind === 'tour' ? t.viewingRequest : t.question}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-1">{t.savedSearches}</h2>
        <p className="text-sm text-gray-600 mb-4">
          {emailConfigured()
            ? t.emailAlertsOn
            : t.emailAlertsOff}
        </p>
        <SavedSearchList searches={savedSearches} />
        {alerts.length > 0 && (
          <div className="mt-5">
            <h3 className="font-semibold mb-2">{t.newMatches}</h3>
            <div className="space-y-2">
              {alerts.map((alert: any) => (
                <Link key={alert.id} href={`/properties/${alert.property_id}`} className="block rounded-lg border p-3 hover:bg-gray-50">
                  <p className="font-medium">{alert.title}</p>
                  <p className="text-sm text-gray-600">
                    {formatCurrency(alert.price)} · {alert.sub_city} · {t.matched} “{alert.search_name}”
                    {alert.emailed_at ? ` · ${t.emailed}` : ''}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {notices.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold mb-4">{t.recentNotices}</h2>
          <div className="space-y-2">
            {notices.map((notice: any) => (
              <div key={notice.id} className="rounded-lg border p-3">
                <p className="font-medium">{notice.subject}</p>
                <p className="text-sm text-gray-600 whitespace-pre-line">{notice.body}</p>
                <p className="text-xs text-gray-400 mt-1">{notice.created_at} · {notice.kind}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {saved.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold mb-4">{t.savedProperties}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {saved.map((property: any) => <PropertyCard key={property.id} property={property} />)}
          </div>
        </section>
      )}
    </div>
  );
}
