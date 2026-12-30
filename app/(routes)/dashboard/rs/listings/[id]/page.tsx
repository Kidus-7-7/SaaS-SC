import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';
import { getProperty } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';
import { ListingEditForm } from '@/components/rs/listing-edit-form';

export default async function RsEditListingPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').rsEditListing;
  if (!user) redirect('/login');
  const { id } = await params;
  const property = getProperty(id) as any;
  if (!property) notFound();

  const owns = property.owner_id === user.id || property.agent_id === user.id;
  if (!owns && user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{t.notYourAd}</h1>
        <p className="text-gray-600 mt-2">{t.onlyEditOwn}</p>
        <Link href="/dashboard/rs" className="inline-block mt-4 underline">{t.backToRsDashboard}</Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <Link href="/dashboard/rs" className="text-sm text-gray-600 hover:underline">← {t.backToRsDashboard}</Link>
      <h1 className="text-3xl font-bold mt-3">{t.editAd}</h1>
      <p className="text-gray-600 mt-1">
        {t.changeDetails.replace('{title}', property.title)}
      </p>
      {property.status === 'rejected' && (
        <div
          className="mt-4 rounded-md border border-red-300 bg-red-50 p-4 text-sm text-red-900"
          data-testid="listing-reject-notice"
          role="alert"
        >
          <p className="font-semibold">{t.notApproved}</p>
          {property.reject_reason ? (
            <p className="mt-1">
              <span className="font-medium">{t.reasonFromAdmin}</span> {property.reject_reason}
            </p>
          ) : (
            <p className="mt-1">{t.notApprovedListing}</p>
          )}
          <p className="mt-1">{t.fixAndResubmit}</p>
        </div>
      )}
      <div className="mt-6">
        <ListingEditForm
          id={property.id}
          initial={{
            title: property.title,
            description: property.description,
            property_type: property.property_type,
            listing_type: property.listing_type,
            price: Number(property.price || 0),
            bedrooms: Number(property.bedrooms || 0),
            bathrooms: Number(property.bathrooms || 0),
            area_sqm: Number(property.area_sqm || 0),
            address: property.address || '',
            sub_city: property.sub_city || '',
            city: property.city || 'Addis Ababa',
            features: Array.isArray(property.features) ? property.features : [],
          }}
        />
      </div>
    </div>
  );
}
