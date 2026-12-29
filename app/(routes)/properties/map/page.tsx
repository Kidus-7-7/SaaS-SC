import Link from 'next/link';
import { listProperties } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { SaveSearchButton } from '@/components/property/save-search-button';
import { PropertyMap } from '@/components/property/property-map';
import { ADDIS_CENTER, SUB_CITY_CENTERS, coordsFor } from '@/lib/utils/geo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const SUB_CITIES = [
  'Bole', 'CMC', 'Kirkos', 'Yeka', 'Sarbet', 'Nifas Silk-Lafto', 'Addis Ketema',
  'Gulele', 'Lideta', 'Kolfe Keranio', 'Akaki Kality',
];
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
    sort: sp.sort,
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
      address: property.address,
      property_type: property.property_type,
      bedrooms: property.bedrooms,
      bathrooms: property.bathrooms,
      area_sqm: property.area_sqm,
      image: property.images?.[0],
      images: property.images ?? [],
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
  for (const key of ['type', 'sub_city', 'property_type', 'min_price', 'max_price', 'bedrooms', 'q', 'sort']) {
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
            See the full list
          </Link>
          <Link href="/properties/map" className="text-sm font-medium underline">
            Show the whole city
          </Link>
        </div>
      </div>

      <form method="get" className="rounded-lg border bg-white p-4 mb-5 grid grid-cols-2 md:grid-cols-7 gap-3 items-end">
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
        <div>
          <Label htmlFor="sort">Sort by</Label>
          <select id="sort" name="sort" defaultValue={sp.sort || ''} className="mt-1 w-full rounded-md border p-2 text-sm">
            <option value="">Recommended</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
            <option value="newest">Newest first</option>
            <option value="beds">Most bedrooms</option>
          </select>
        </div>
        <Button type="submit" className="w-full">Apply filters</Button>
      </form>

      <div className="h-[820px] overflow-hidden rounded-lg border md:h-[640px]">
        <PropertyMap listings={listings} center={center} zoom={zoom} filters={filters} />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-gray-500">
          Point to a home on the right to see its pin on the map. Click a home to open its pin.
          Move the map, then press Search this area to find homes in that part of the city.
          For a distance search, click the map to move the black pin, pick a distance in the box on the map, then press Search this radius.
        </p>
        <Link href="/properties/map" className="text-xs font-medium underline">Reset the map</Link>
      </div>
    </div>
  );
}
