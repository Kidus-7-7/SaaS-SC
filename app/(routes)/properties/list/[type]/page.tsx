import Link from 'next/link';
import { listProperties } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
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
  const savedFilters: Record<string, string> = { listing_type: listingType === 'rent' ? 'rent' : 'buy' };
  for (const key of ['q', 'sub_city', 'property_type', 'min_price', 'max_price', 'bedrooms', 'bathrooms']) {
    if (sp[key]) savedFilters[key] = String(sp[key]);
  }
  const canSaveSearch = Object.keys(savedFilters).length > 1;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">
            {listingType === 'rent' ? 'Homes for rent' : 'Homes for sale'} in Ethiopia
          </h1>
          <p className="text-gray-600 mt-1">{properties.length} properties found</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {canSaveSearch && <SaveSearchButton filters={savedFilters} loggedIn={Boolean(user)} />}
          <Link
            href={`/properties/map?type=${listingType === 'rent' ? 'rent' : 'buy'}`}
            className="text-sm font-medium underline"
          >
            View on map
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <aside className="lg:col-span-1">
          <form method="get" className="rounded-lg border p-5 space-y-4 bg-white">
            <div>
              <Label htmlFor="q">Keyword</Label>
              <Input id="q" name="q" defaultValue={sp.q || ''} placeholder="Bole, villa, garden..." />
            </div>
            <div>
              <Label htmlFor="sub_city">Sub city</Label>
              <select id="sub_city" name="sub_city" defaultValue={sp.sub_city || ''} className="mt-1 rounded-md border p-2 text-sm">
                <option value="">Any area</option>
                {SUB_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </div>
            <div>
              <Label htmlFor="property_type">Property type</Label>
              <select id="property_type" name="property_type" defaultValue={sp.property_type || ''} className="mt-1 rounded-md border p-2 text-sm capitalize">
                <option value="">Any type</option>
                {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="min_price">Min price</Label>
                <Input id="min_price" name="min_price" type="number" defaultValue={sp.min_price || ''} placeholder="0" />
              </div>
              <div>
                <Label htmlFor="max_price">Max price</Label>
                <Input id="max_price" name="max_price" type="number" defaultValue={sp.max_price || ''} placeholder="Any" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label htmlFor="bedrooms">Bedrooms</Label>
                <select id="bedrooms" name="bedrooms" defaultValue={sp.bedrooms || ''} className="mt-1 rounded-md border p-2 text-sm">
                  <option value="">Any</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="bathrooms">Bathrooms</Label>
                <select id="bathrooms" name="bathrooms" defaultValue={sp.bathrooms || ''} className="mt-1 rounded-md border p-2 text-sm">
                  <option value="">Any</option>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}+</option>)}
                </select>
              </div>
            </div>
            <div>
              <Label htmlFor="sort">Sort</Label>
              <select id="sort" name="sort" defaultValue={sp.sort || ''} className="mt-1 rounded-md border p-2 text-sm w-full">
                <option value="">Newest</option>
                <option value="price_asc">Price low to high</option>
                <option value="price_desc">Price high to low</option>
                <option value="beds">Most bedrooms</option>
              </select>
            </div>
            <div className="flex gap-2">
              <Button type="submit" className="flex-1">Apply filters</Button>
              {activeFilters > 0 && (
                <Link href={`/properties/list/${type}`}><Button variant="outline" type="button">Clear</Button></Link>
              )}
            </div>
          </form>

          <div className="mt-6 space-y-4">
            <AdSlot slot="list" />
            <div className="rounded-lg border p-4 text-sm text-gray-600">
              <p className="font-medium text-gray-900 mb-1">Are you an agent?</p>
              <p>Get a verified profile and see how many people view your listings.</p>
              <Link href="/pricing" className="mt-2 inline-block font-medium underline">See plans</Link>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-3">
          {properties.length === 0 ? (
            <div className="rounded-lg border p-10 text-center">
              <p className="font-medium">No property matches these filters.</p>
              <p className="text-gray-600 mt-1">Try a wider price range or another area.</p>
              <Link href={`/properties/list/${type}`} className="inline-block mt-4">
                <Button variant="outline">Show all listings</Button>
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
