export const ADDIS_CENTER: [number, number] = [9.0192, 38.7525];

/** Rough centre of each sub city, used when a listing has no point of its own. */
export const SUB_CITY_CENTERS: Record<string, [number, number]> = {
  Bole: [9.0105, 38.7925],
  CMC: [9.0198, 38.845],
  Kirkos: [9.014, 38.7638],
  Yeka: [9.04, 38.88],
  Sarbet: [9.0091, 38.7431],
  'Nifas Silk-Lafto': [8.9937, 38.7268],
  'Addis Ketema': [9.034, 38.741],
  Gulele: [9.055, 38.745],
  Lideta: [9.016, 38.742],
  'Kolfe Keranio': [9.03, 38.705],
  'Akaki Kality': [8.94, 38.78],
};

export type LatLng = { lat: number; lng: number };

/** The distance between two points on the earth, in kilometres. */
export function distanceKm(from: LatLng, to: LatLng): number {
  const earthKm = 6371;
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthKm * Math.asin(Math.sqrt(Math.min(1, h)));
}

/** The smallest box that holds a circle. The database uses it to drop far listings fast. */
export function radiusBox(center: LatLng, km: number) {
  const dLat = km / 111.32;
  const dLng = km / Math.max(1e-6, 111.32 * Math.cos((center.lat * Math.PI) / 180));
  return {
    minLat: center.lat - dLat,
    maxLat: center.lat + dLat,
    minLng: center.lng - dLng,
    maxLng: center.lng + dLng,
  };
}

/** The distances a person can pick for a radius search, in kilometres. */
export const RADIUS_CHOICES = [1, 2, 3, 5, 10, 20] as const;

/** A small steady offset, so pins in the same area do not sit on top of each other. */
function jitter(seed: string): [number, number] {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) % 100000;
  const angle = (hash % 360) * (Math.PI / 180);
  const radius = 0.0006 + (hash % 17) * 0.00016;
  return [Math.sin(angle) * radius, Math.cos(angle) * radius];
}

/** The point to show for a listing: its own point, or the centre of its area. */
export function coordsFor(property: {
  id?: string;
  latitude?: number | null;
  longitude?: number | null;
  sub_city?: string | null;
}): LatLng {
  if (typeof property.latitude === 'number' && typeof property.longitude === 'number') {
    return { lat: property.latitude, lng: property.longitude };
  }
  const center = (property.sub_city && SUB_CITY_CENTERS[property.sub_city]) || ADDIS_CENTER;
  const [dLat, dLng] = jitter(property.id || property.sub_city || 'addis');
  return { lat: center[0] + dLat, lng: center[1] + dLng };
}
