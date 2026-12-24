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
};

export type LatLng = { lat: number; lng: number };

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
