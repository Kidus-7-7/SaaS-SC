import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser, canPublishAds } from '@/lib/auth';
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
import { Button } from '@/components/ui/button';
import { ListingActions } from '@/components/property/listing-actions';
import { PropertyCard } from '@/components/property-card';
import { formatCurrency } from '@/lib/utils/format';

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ submitted?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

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
          <h1 className="text-3xl font-bold">Hello, {user.full_name.split(' ')[0]}</h1>
          <p className="text-gray-600 mt-1 capitalize">{user.role} account · {user.email}</p>
        </div>
        <div className="flex gap-2">
          {canPost && <Link href="/sell"><Button>Add a listing</Button></Link>}
          <Link href="/analytics"><Button variant="outline">Analytics</Button></Link>
        </div>
      </div>

      {sp.submitted && (
        <div className="rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-900">
          Your listing was submitted. Our team will review it, then it appears in search.
        </div>
      )}

      <section className="grid sm:grid-cols-3 gap-4">
        <div className="rounded-lg border p-5">
          <p className="text-sm text-gray-600">Active listings</p>
          <p className="text-3xl font-bold mt-1">{unique.filter((p: any) => p.status === 'available').length}</p>
        </div>
        <div className="rounded-lg border p-5">
          <p className="text-sm text-gray-600">Messages</p>
          <p className="text-3xl font-bold mt-1">{inquiries.length}</p>
          {unread > 0 && <p className="text-xs text-blue-700 mt-1">{unread} new lead</p>}
        </div>
        <div className="rounded-lg border p-5">
          <p className="text-sm text-gray-600">Plan</p>
          <p className="text-3xl font-bold mt-1">{subscription ? subscription.plan_name : 'Basic'}</p>
          <p className="text-xs text-gray-500 mt-1">All features are open to everyone.</p>
        </div>
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-4">My listings</h2>
        {unique.length === 0 ? (
          <div className="rounded-lg border p-10 text-center">
            <p className="font-medium">You have no listing yet.</p>
            {canPost ? (
              <>
                <p className="text-gray-600 mt-1">Add your first property and reach buyers across Ethiopia.</p>
                <Link href="/sell" className="inline-block mt-4"><Button>List a property</Button></Link>
              </>
            ) : (
              <p className="text-gray-600 mt-1">
                Only Real Estate (RS) company accounts and admins can publish ads. Agent accounts cannot publish ads.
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
          <h2 className="text-2xl font-bold">Messages and viewing requests</h2>
          <Link href="/messages" className="text-sm font-medium underline">Open inbox</Link>
        </div>
        {inquiries.length === 0 ? (
          <p className="text-gray-600">No messages yet.</p>
        ) : (
          <div className="space-y-3">
            {inquiries.slice(0, 5).map((inquiry: any) => (
              <Link key={inquiry.id} href={`/messages?c=${inquiry.id}`} className="block rounded-lg border p-4 hover:bg-gray-50">
                <div className="flex justify-between gap-3">
                  <div>
                    <p className="font-medium">{inquiry.property_title}</p>
                    <p className="text-sm text-gray-600 line-clamp-1">{inquiry.message}</p>
                  </div>
                  <span className="text-xs text-gray-500 capitalize shrink-0">{inquiry.kind === 'tour' ? 'Viewing request' : 'Question'}</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-2xl font-bold mb-1">Saved searches</h2>
        <p className="text-sm text-gray-600 mb-4">
          {emailConfigured()
            ? 'We email you when a new home matches a saved search.'
            : 'New matches show here. Email alerts start when the site owner adds the email key.'}
        </p>
        <SavedSearchList searches={savedSearches} />
        {alerts.length > 0 && (
          <div className="mt-5">
            <h3 className="font-semibold mb-2">New matches for you</h3>
            <div className="space-y-2">
              {alerts.map((alert: any) => (
                <Link key={alert.id} href={`/properties/${alert.property_id}`} className="block rounded-lg border p-3 hover:bg-gray-50">
                  <p className="font-medium">{alert.title}</p>
                  <p className="text-sm text-gray-600">
                    {formatCurrency(alert.price)} · {alert.sub_city} · matched “{alert.search_name}”
                    {alert.emailed_at ? ' · emailed' : ''}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {notices.length > 0 && (
        <section>
          <h2 className="text-2xl font-bold mb-4">Recent notices</h2>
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
          <h2 className="text-2xl font-bold mb-4">Saved properties</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {saved.map((property: any) => <PropertyCard key={property.id} property={property} />)}
          </div>
        </section>
      )}
    </div>
  );
}
