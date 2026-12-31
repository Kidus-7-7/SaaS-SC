import Link from 'next/link';
import { listProperties } from '@/lib/db';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';
import { getDictionary, isLang } from '@/lib/i18n';
import { SaveSearchButton } from '@/components/property/save-search-button';
import { PropertyCard } from '@/components/property-card';
import { AdSlot } from '@/components/ad-slot';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const SUB_CITIES = [
  'Bole', 'CMC', 'Kirkos', 'Yeka', 'Sarbet', 'Nifas Silk-Lafto', 'Addis Ketema',
  'Gulele', 'Lideta', 'Kolfe Keranio', 'Akaki Kality',
];
const TYPES = ['house', 'apartment', 'villa', 'commercial', 'land'];

export default async function ListPage({
  params,
  searchParams,
}: {
  params: Promise<{ type: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { type } = await params;
  const sp = await searchParams;
  const listingType = type === 'rent' ? 'rent' : 'sale';

  const num = (key: string) => (sp[key] ? Number(sp[key]) : undefined);
  const properties = listProperties({
    listingType,
    q: sp.q,
    propertyType: sp.property_type,
    subCity: sp.sub_city,
    minPrice: num('min_price'),
    maxPrice: num('max_price'),
    bedrooms: num('bedrooms'),
    bathrooms: num('bathrooms'),
    sort: sp.sort,
  });

  const activeFilters = Object.entries(sp).filter(([, v]) => v).length;

  const user = await getSessionUser();
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').list;
  const savedFilters: Record<string, string> = { listing_type: listingType === 'rent' ? 'rent' : 'buy' };
  for (const key of ['q', 'sub_city', 'property_type', 'min_price', 'max_price', 'bedrooms', 'bathrooms']) {
    if (sp[key]) savedFilters[key] = String(sp[key]);
  }
  const canSaveSearch = Object.keys(savedFilters).length > 1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{listingType === 'rent' ? t.eyebrowRent : t.eyebrowBuy}</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight">
            {listingType === 'rent' ? t.homesForRent : t.homesForSale} {t.inEthiopia}
          </h1>
          <p className="text-gray-600 mt-2">
            <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-sm shadow-card ring-1 ring-black/5">
              {properties.length} {t.propertiesFound}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {canSaveSearch && <SaveSearchButton filters={savedFilters} loggedIn={Boolean(user)} />}
          <Link
            href={`/properties/map?type=${listingType === 'rent' ? 'rent' : 'buy'}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium text-gray-800 shadow-card transition-colors hover:border-primary/30 hover:text-primary"
          >
            {t.viewOnMap}
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <aside className="lg:col-span-1">
          <form method="get" className="rounded-2xl border border-black/5 bg-white p-5 space-y-4 shadow-card lg:sticky lg:top-24">
            <div>
              <Label htmlFor="q">{t.keyword}</Label>
              <Input id="q" name="q" defaultValue={sp.q || ''} placeholder={t.keywordPlaceholder} />
            </div>
            <div>
              <Label htmlFor="sub_city">{t.subCity}</Label>
              <select id="sub_city" name="sub_city" defaultValue={sp.sub_city || ''} className="mt-1 rounded-md border p-2 text-sm">
                <option value="">{t.anyArea}</option>
                {SUB_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="property_type">{t.propertyType}</Label>
              <select id="property_type" name="property_type" defaultValue={sp.property_type || ''} className="mt-1 rounded-md border p-2 text-sm capitalize">
                <option value="">{t.anyType}</option>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="min_price">{t.minPrice}</Label>
                <Input id="min_price" name="min_price" type="number" defaultValue={sp.min_price || ''} placeholder="0" />
              </div>
              <div>
                <Label htmlFor="max_price">{t.maxPrice}</Label>
                <Input id="max_price" name="max_price" type="number" defaultValue={sp.max_price || ''} placeholder="Any" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="bedrooms">{t.bedrooms}</Label>
                <select id="bedrooms" name="bedrooms" defaultValue={sp.bedrooms || ''} className="mt-1 rounded-md border p-2 text-sm">
                  <option value="">{t.any}</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="bathrooms">{t.bathrooms}</Label>
                <select id="bathrooms" name="bathrooms" defaultValue={sp.bathrooms || ''} className="mt-1 rounded-md border p-2 text-sm">
                  <option value="">{t.any}</option>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="sort">{t.sort}</Label>
              <select id="sort" name="sort" defaultValue={sp.sort || ''} className="mt-1 rounded-md border p-2 text-sm w-full">
                <option value="">{t.newest}</option>
                <option value="price_asc">{t.priceLowToHigh}</option>
                <option value="price_desc">{t.priceHighToLow}</option>
                <option value="beds">{t.mostBedrooms}</option>
              </select>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">{t.applyFilters}</Button>
              {activeFilters > 0 && (
                <Link href={`/properties/list/${type}`}><Button variant="outline" type="button">{t.clear}</Button></Link>
              )}
            </div>
          </form>

          <div className="mt-6 space-y-4">
            <AdSlot slot="list" />
            <AdSlot slot="list2" />
            <div className="rounded-2xl border border-primary/10 bg-primary/5 p-5 text-sm text-gray-700">
              <p className="font-semibold text-gray-900 mb-1">{t.areYouAgent}</p>
              <p>{t.agentPitch}</p>
              <Link href="/pricing" className="mt-2 inline-block font-medium text-primary hover:underline">{t.seePlans}</Link>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-3">
          {properties.length === 0 ? (
            <div className="rounded-2xl border border-black/5 bg-white p-10 text-center shadow-card">
              <p className="font-medium">{t.noMatches}</p>
              <p className="text-gray-600 mt-1">{t.tryWider}</p>
              <Link href={`/properties/list/${type}`} className="inline-block mt-4">
                <Button variant="outline">{t.showAll}</Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {properties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
