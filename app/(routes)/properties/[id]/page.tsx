import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import {
  Bed, Bath, Square, MapPin, PlayCircle, CalendarDays, ShieldCheck,
  Bus, GraduationCap, Stethoscope, ShoppingBasket, Plane, TrendingUp, Rotate3d,
} from 'lucide-react';
import { areaStats, getProperty, listProperties } from '@/lib/db';
import { areaFor } from '@/lib/utils/areas';
import { isRemoteImage } from '@/lib/utils/images';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';
import { getDictionary, isLang } from '@/lib/i18n';
import { formatCurrency } from '@/lib/utils/format';
import { ContactForm } from '@/components/property/contact-form';
import { AdSlot } from '@/components/ad-slot';
import { TourVideo } from '@/components/property/tour-video';
import { Tour360 } from '@/components/property/tour-360';
import { SaveButton } from '@/components/property/save-button';
import { PropertyGallery } from '@/components/property/gallery';
import { PropertyCard } from '@/components/property-card';
import { PropertyMap } from '@/components/property/property-map';
import { coordsFor } from '@/lib/utils/geo';

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').detail;
  const property = getProperty(id, { track: true, viewerId: user?.id ?? null });
  if (!property) notFound();
  // A listing waiting for review, or not approved, stays hidden from buyers.
  const ownerView = Boolean(user && (user.role === 'admin' || user.id === property.owner_id || user.id === property.agent_id));
  const hiddenStatus = property.status === 'pending' || property.status === 'rejected';
  if (hiddenStatus && !ownerView) notFound();

  const similar = listProperties({ subCity: property.sub_city, limit: 4 })
    .filter((p: any) => p.id !== property.id)
    .slice(0, 3);

  const comparables = listProperties({ subCity: property.sub_city, propertyType: property.property_type, limit: 30 })
    .filter((p: any) => p.area_sqm > 0);
  const area = areaFor(property.sub_city);
  const knownArea = area.name !== 'Addis Ababa';
  const stats = areaStats(knownArea ? area.name : null);
  const areaListHref = `/properties/list/${property.listing_type === 'rent' ? 'rent' : 'buy'}${
    knownArea ? `?sub_city=${encodeURIComponent(area.name)}` : ''
  }`;

  const point = coordsFor(property);

  const estimate = comparables.length
    ? Math.round(
        (property.area_sqm || 0) *
          (comparables.reduce((sum: number, p: any) => sum + p.price / p.area_sqm, 0) / comparables.length)
      )
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link href={`/properties/list/${property.listing_type === 'rent' ? 'rent' : 'buy'}`} className="text-sm text-gray-600 hover:underline">
        ← {t.backToListings}
      </Link>

      {hiddenStatus && (
        <div className={`mt-4 rounded-md border p-4 text-sm ${property.status === 'rejected' ? 'border-red-200 bg-red-50 text-red-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
          {property.status === 'pending'
            ? t.pendingMsg
            : t.rejectedMsg}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{property.title}</h1>
          <p className="mt-2 flex items-center text-gray-600">
            <MapPin className="h-4 w-4 mr-1" />{' '}
            {[property.address, property.sub_city, property.city]
              .filter((part, index, all) => part && (index === 0 || !String(all[0]).includes(part)))
              .join(', ')}
          </p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold">{formatCurrency(property.price)}</p>
          <p className="text-sm text-gray-600">{property.listing_type === 'rent' ? t.perMonth : t.salePrice} · {property.views} {t.views}</p>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <PropertyGallery title={property.title} images={property.images ?? []} />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-lg border p-4">
            <div className="flex items-center gap-2"><Bed className="h-5 w-5" /><span>{property.bedrooms} {t.bedrooms}</span></div>
            <div className="flex items-center gap-2"><Bath className="h-5 w-5" /><span>{property.bathrooms} {t.baths}</span></div>
            <div className="flex items-center gap-2"><Square className="h-5 w-5" /><span>{property.area_sqm} m²</span></div>
            <div className="flex items-center gap-2 capitalize"><ShieldCheck className="h-5 w-5" /><span>{property.property_type}</span></div>
          </div>

          <section className="rounded-lg border p-6">
            <h2 className="text-xl font-semibold mb-3">{t.aboutThisProperty}</h2>
            <p className="text-gray-700 whitespace-pre-line">{property.description}</p>
            {property.features?.length > 0 && (
              <>
                <h3 className="font-semibold mt-5 mb-2">{t.features}</h3>
                <div className="flex flex-wrap gap-2">
                  {property.features.map((feature: string) => (
                    <span key={feature} className="rounded-full bg-gray-100 px-3 py-1 text-sm">{feature}</span>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="rounded-lg border p-6" data-testid="listing-map">
            <h2 className="text-xl font-semibold mb-1">{t.whereThisHomeIs}</h2>
            <p className="text-xs text-gray-500">
              {property.address || property.sub_city}. {t.mapNote}
            </p>
            <div className="mt-3 h-[260px] overflow-hidden rounded-md border">
              <PropertyMap
                key={property.id}
                center={[point.lat, point.lng]}
                zoom={15}
                filters={{}}
                plain
                showList={false}
                listings={[{
                  id: property.id,
                  title: property.title,
                  price: property.price,
                  listing_type: property.listing_type,
                  property_type: property.property_type,
                  sub_city: property.sub_city,
                  address: property.address,
                  bedrooms: property.bedrooms,
                  bathrooms: property.bathrooms,
                  area_sqm: property.area_sqm,
                  image: property.images?.[0],
                  lat: point.lat,
                  lng: point.lng,
                }]}
              />
            </div>
          </section>

          <section className="rounded-lg border p-6" data-testid="area-guide">
            <h2 className="text-xl font-semibold mb-1">{`${t.livingIn} ${area.name}`}</h2>
            <p className="text-xs text-gray-500">{t.areaGuideNote}</p>
            <p className="text-gray-700 mt-3">{area.summary}</p>

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <h3 className="flex items-center gap-2 font-medium"><Bus className="h-4 w-4" /> {t.gettingAround}</h3>
                <ul className="mt-1 text-sm text-gray-700 list-disc pl-5 space-y-1">
                  {area.gettingAround.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="flex items-center gap-2 font-medium"><GraduationCap className="h-4 w-4" /> {t.schools}</h3>
                <ul className="mt-1 text-sm text-gray-700 list-disc pl-5 space-y-1">
                  {area.schools.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="flex items-center gap-2 font-medium"><Stethoscope className="h-4 w-4" /> {t.health}</h3>
                <ul className="mt-1 text-sm text-gray-700 list-disc pl-5 space-y-1">
                  {area.health.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
              <div>
                <h3 className="flex items-center gap-2 font-medium"><ShoppingBasket className="h-4 w-4" /> {t.everydayLife}</h3>
                <ul className="mt-1 text-sm text-gray-700 list-disc pl-5 space-y-1">
                  {area.everyday.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            </div>

            <p className="mt-4 text-sm text-gray-700"><span className="font-medium">{t.goodFor}</span> {area.bestFor}</p>

            <div className="mt-5 rounded-md bg-gray-50 p-4">
              <h3 className="flex items-center gap-2 font-medium"><TrendingUp className="h-4 w-4" /> {t.numbersFromListings}</h3>
              <div className="mt-2 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div><p className="text-lg font-semibold">{stats.forSale}</p><p className="text-gray-600">{t.forSale}</p></div>
                <div><p className="text-lg font-semibold">{stats.forRent}</p><p className="text-gray-600">{t.forRent}</p></div>
                <div>
                  <p className="text-lg font-semibold">{stats.perSqm ? formatCurrency(stats.perSqm) : '—'}</p>
                  <p className="text-gray-600">{t.averagePerM2}</p>
                </div>
                <div>
                  <p className="text-lg font-semibold">{stats.avgRent ? formatCurrency(stats.avgRent) : '—'}</p>
                  <p className="text-gray-600">{t.averageRent}</p>
                </div>
              </div>
              {stats.minPrice !== null && stats.maxPrice !== null && (
                <p className="mt-2 text-sm text-gray-700">
                  {t.askingPricesRun} {formatCurrency(stats.minPrice)} {t.to} {formatCurrency(stats.maxPrice)}.
                </p>
              )}
              <p className="mt-1 text-xs text-gray-500">
                {`${t.numbersComeFrom} ${stats.total} ${stats.total === 1 ? t.listingSingular : t.listingPlural} ${t.listingsOn}`}
              </p>
            </div>

            <p className="mt-4 flex items-center gap-2 text-sm text-gray-700">
              <Plane className="h-4 w-4" /> {t.kmFromAirport.replace('{n}', String(area.airportKm))}
            </p>

            <div className="mt-4 flex flex-wrap gap-4">
              <Link href={areaListHref} className="text-sm font-medium underline">{t.seeAllHomesIn} {area.name}</Link>
              {knownArea && (
                <Link href={`/properties/map?sub_city=${encodeURIComponent(area.name)}`} className="text-sm font-medium underline">
                  {t.showOnMap} {area.name} {t.onTheMap}
                </Link>
              )}
            </div>
          </section>

          {Array.isArray(property.tour_rooms) && property.tour_rooms.length > 0 && (
            <section className="rounded-lg border p-6">
              <h2 className="text-xl font-semibold mb-1 flex items-center gap-2">
                <Rotate3d className="h-5 w-5" /> {t.walkthrough3d}
              </h2>
              <p className="mb-3 text-sm text-gray-600">
                {t.walkthroughNote}
              </p>
              <Tour360 rooms={property.tour_rooms} title={property.title} />
            </section>
          )}

          {property.tour_url && (
            <section className="rounded-lg border p-6">
              <h2 className="text-xl font-semibold mb-3 flex items-center gap-2">
                <PlayCircle className="h-5 w-5" /> {t.videoTour}
              </h2>
              <TourVideo url={property.tour_url} title={property.title} />
            </section>
          )}

          {estimate && (
            <section className="rounded-lg border p-6 bg-blue-50 border-blue-200">
              <h2 className="text-lg font-semibold">{t.balebetEstimate}</h2>
              <p className="text-3xl font-bold mt-1">{formatCurrency(estimate)}</p>
              <p className="text-sm text-gray-700 mt-2">
                {t.estimateNote} {comparables.length} {t.similarListings} {property.property_type} {t.listingsIn} {property.sub_city}.
                {t.useAsStartingPoint}
              </p>
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <div className="rounded-lg border p-5">
            <h2 className="font-semibold mb-1">{property.agent_role === 'rs' ? t.realEstateCompany : t.listingAgent}</h2>
            {property.agent_name ? (
              <div className="flex items-center gap-3 mt-3">
                {(() => {
                  const isRs = property.agent_role === 'rs';
                  const brand = isRs ? property.agent_logo || property.agent_avatar : property.agent_avatar;
                  if (!brand) {
                    return (
                      <div className="h-12 w-12 rounded-full bg-gray-200 flex items-center justify-center font-semibold">
                        {String(property.agent_name).charAt(0)}
                      </div>
                    );
                  }
                  return (
                    <div
                      className={`relative h-12 w-12 overflow-hidden shrink-0 ${
                        isRs ? 'rounded-xl border bg-white' : 'rounded-full bg-gray-100'
                      }`}
                    >
                      <Image
                        src={brand}
                        alt={property.agent_name}
                        fill
                        unoptimized={isRemoteImage(brand)}
                        className={isRs ? 'object-contain p-1.5' : 'object-cover'}
                      />
                    </div>
                  );
                })()}
                <div>
                  <Link href={`/agents/${property.agent_id}`} className="font-medium hover:underline">{property.agent_name}</Link>
                  <p className="text-sm text-gray-600">{property.agent_agency}</p>
                  {property.agent_license && <p className="text-xs text-gray-500">License {property.agent_license}</p>}
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-600 mt-2">{t.postedByOwner}</p>
            )}

            <div className="mt-5 space-y-3">
              <ContactForm
                propertyId={property.id}
                agentName={property.agent_name || undefined}
                defaultName={user?.full_name ?? ''}
                defaultEmail={user?.email ?? ''}
                loggedIn={Boolean(user)}
              />
              <SaveButton propertyId={property.id} loggedIn={Boolean(user)} />
              <Link href="/pricing" className="flex items-center justify-center gap-2 text-xs text-gray-500 hover:underline">
                <CalendarDays className="h-3 w-3" /> {t.agentsSeePerformance}
              </Link>
            </div>
          </div>
          <AdSlot slot="sidebar" />
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="mt-14">
          <h2 className="text-2xl font-bold mb-4">{t.moreIn} {property.sub_city}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {similar.map((item: any) => <PropertyCard key={item.id} property={item} />)}
          </div>
        </section>
      )}
    </div>
  );
}
