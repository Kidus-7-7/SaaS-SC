import Link from 'next/link';
import { listProperties } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { SaveSearchButton } from '@/components/property/save-search-button';
import { PropertyCard } from '@/components/property-card';
import { PropertyMap } from '@/components/property/property-map';
import { ADDIS_CENTER, SUB_CITY_CENTERS, coordsFor } from '@/lib/utils/geo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const SUB_CITIES = ['Bole', 'CMC', 'Kirkos', 'Yeka', 'Sarbet', 'Nifas Silk-Lafto', 'Addis Ketema'];
const TYPES = ['house', 'apartment', 'villa', 'commercial', 'land'];

export default async function MapSearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const sp = await searchParams;
  const num = (key: string) => (sp[key] ? Number(sp[key]) : undefined);
  const hasArea = ['min_lat', 'max_lat', 'min_lng', 'max_lng'].every((key) => sp[key] !== undefined);
  const radiusKm = Number(sp.radius_km);
  const hasRadius = Boolean(sp.near_lat && sp.near_lng) && Number.isFinite(radiusKm) && radiusKm > 0;
  const nearLat = Number(sp.near_lat);
  const nearLng = Number(sp.near_lng);

  const properties = listProperties({
    listingType: sp.type === 'rent' ? 'rent' : sp.type === 'buy' ? 'sale' : undefined,
    propertyType: sp.property_type,
    subCity: sp.sub_city,
    q: sp.q,
    minPrice: num('min_price'),
    maxPrice: num('max_price'),
    bedrooms: num('bedrooms'),
    minLat: hasArea && !hasRadius ? num('min_lat') : undefined,
    maxLat: hasArea && !hasRadius ? num('max_lat') : undefined,
    minLng: hasArea && !hasRadius ? num('min_lng') : undefined,
    maxLng: hasArea && !hasRadius ? num('max_lng') : undefined,
    nearLat: hasRadius ? nearLat : undefined,
    nearLng: hasRadius ? nearLng : undefined,
    radiusKm: hasRadius ? radiusKm : undefined,
    limit: 200,
  });

  const listings = properties.map((property: any) => {
    const point = coordsFor(property);
    return {
      id: property.id,
      title: property.title,
      price: property.price,
      listing_type: property.listing_type,
      sub_city: property.sub_city,
      image: property.images?.[0],
      lat: point.lat,
      lng: point.lng,
      distance_km: property.distance_km,
    };
  });

  const center: [number, number] = hasRadius
    ? [nearLat, nearLng]
    : hasArea
      ? [(Number(sp.min_lat) + Number(sp.max_lat)) / 2, (Number(sp.min_lng) + Number(sp.max_lng)) / 2]
      : sp.sub_city && SUB_CITY_CENTERS[sp.sub_city]
        ? SUB_CITY_CENTERS[sp.sub_city]
        : ADDIS_CENTER;
  const zoom = hasRadius || hasArea || (sp.sub_city && SUB_CITY_CENTERS[sp.sub_city]) ? 13 : 11;

  // Keep the filters when the visitor searches the area they moved to on the map.
  const filters: Record<string, string> = {};
  for (const key of ['type', 'sub_city', 'property_type', 'min_price', 'max_price', 'bedrooms', 'q']) {
    if (sp[key]) filters[key] = String(sp[key]);
  }
  // The map needs the point and the distance, so it can draw the circle.
  if (hasRadius) {
    filters.near_lat = String(nearLat);
    filters.near_lng = String(nearLng);
    filters.radius_km = String(radiusKm);
  }

  // The same filters, in the shape a saved search stores.
  const savedFilters: Record<string, string> = {};
  if (sp.type === 'rent' || sp.type === 'buy') savedFilters.listing_type = sp.type;
  for (const key of ['sub_city', 'property_type', 'min_price', 'max_price', 'bedrooms', 'q']) {
    if (sp[key]) savedFilters[key] = String(sp[key]);
  }
  if (hasArea && !hasRadius) {
    for (const key of ['min_lat', 'max_lat', 'min_lng', 'max_lng']) savedFilters[key] = String(sp[key]);
  }
  if (hasRadius) {
    savedFilters.near_lat = String(nearLat);
    savedFilters.near_lng = String(nearLng);
    savedFilters.radius_km = String(radiusKm);
  }
  const canSaveSearch = Object.keys(savedFilters).length > 0;
  const user = await getSessionUser();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="text-3xl font-bold">Map search</h1>
          <p className="text-gray-600 mt-1">
            {properties.length} {properties.length === 1 ? 'property' : 'properties'}
            {hasRadius
              ? ` within ${radiusKm} km of the point`
              : hasArea
                ? ' in the area you selected'
                : sp.sub_city ? ` in ${sp.sub_city}` : ' in Addis Ababa'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          {canSaveSearch && <SaveSearchButton filters={savedFilters} loggedIn={Boolean(user)} />}
          <Link
            href={`/properties/list/${sp.type === 'rent' ? 'rent' : 'buy'}?${new URLSearchParams(filters).toString()}`}
            className="text-sm font-medium underline"
          >
            Back to the list
          </Link>
        </div>
      </div>

      <form method="get" className="rounded-lg border bg-white p-4 mb-5 grid grid-cols-2 md:grid-cols-6 gap-3 items-end">
        <div>
          <Label htmlFor="type">Buy or rent</Label>
          <select id="type" name="type" defaultValue={sp.type || ''} className="mt-1 w-full rounded-md border p-2 text-sm">
            <option value="">Any</option>
            <option value="buy">Buy</option>
            <option value="rent">Rent</option>
          </select>
        </div>
        <div>
          <Label htmlFor="sub_city">Sub city</Label>
          <select id="sub_city" name="sub_city" defaultValue={sp.sub_city || ''} className="mt-1 w-full rounded-md border p-2 text-sm">
            <option value="">Any area</option>
            {SUB_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="property_type">Type</Label>
          <select id="property_type" name="property_type" defaultValue={sp.property_type || ''} className="mt-1 w-full rounded-md border p-2 text-sm capitalize">
            <option value="">Any type</option>
            {TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="max_price">Max price</Label>
          <Input id="max_price" name="max_price" type="number" defaultValue={sp.max_price || ''} placeholder="Any" />
        </div>
        <div>
          <Label htmlFor="bedrooms">Bedrooms</Label>
          <select id="bedrooms" name="bedrooms" defaultValue={sp.bedrooms || ''} className="mt-1 w-full rounded-md border p-2 text-sm">
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
          </select>
        </div>
        <Button type="submit" className="w-full">Apply filters</Button>
      </form>

      <div className="h-[480px] rounded-lg border overflow-hidden">
        <PropertyMap listings={listings} center={center} zoom={zoom} filters={filters} />
      </div>

      <p className="text-xs text-gray-500 mt-2">
        Move the map, then press Search this area to find homes in that part of the city.
        For a distance search, click the map to move the black pin, pick a distance in the box on the map, then press Search this radius.
      </p>

      <section className="mt-8">
        <h2 className="text-2xl font-bold mb-4">
          {hasRadius ? `Homes within ${radiusKm} km` : 'Homes on this map'}
        </h2>
        {properties.length === 0 ? (
          <div className="rounded-lg border p-10 text-center">
            <p className="font-medium">No property in this area.</p>
            <p className="text-gray-600 mt-1">Move the map, widen the filters, or search a wider area.</p>
            <Link href="/properties/map" className="inline-block mt-4"><Button variant="outline">Show the whole city</Button></Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {properties.map((property: any) => <PropertyCard key={property.id} property={property} />)}
          </div>
        )}
      </section>
    </div>
  );
}
