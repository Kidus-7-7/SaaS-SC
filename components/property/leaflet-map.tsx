'use client';

import 'leaflet/dist/leaflet.css';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import L from 'leaflet';
import { formatCurrency } from '@/lib/utils/format';
import { imageAtWidth, isRemoteImage } from '@/lib/utils/images';
import { CardGallery } from '@/components/property-card-gallery';
import { RADIUS_CHOICES } from '@/lib/utils/geo';

export type MapListing = {
  id: string;
  title: string;
  price: number;
  listing_type: string;
  property_type?: string;
  sub_city: string;
  address?: string;
  bedrooms?: number;
  bathrooms?: number;
  area_sqm?: number;
  image?: string;
  /** All the photos of the home. The small card in the list can swipe through them. */
  images?: string[];
  lat: number;
  lng: number;
  distance_km?: number;
};

export type MapProps = {
  listings: MapListing[];
  center: [number, number];
  zoom: number;
  /** The filters to keep when the visitor searches the area they moved to. */
  filters: Record<string, string>;
  /** Show the list of homes next to the map. Off for a single home. */
  showList?: boolean;
  /** Hide the buttons and the distance box, for a small map on a detail page. */
  plain?: boolean;
};

/** How close two homes must be on screen before they share one pin. */
const GROUP_PIXELS = 52;
const ZOOM_TO_SPLIT = 17;

function priceLabel(listing: MapListing) {
  return listing.listing_type === 'rent'
    ? `${Math.round(listing.price / 1000)}k/mo`
    : `${(listing.price / 1000000).toFixed(1)}M`;
}

function shortPrice(listing: MapListing) {
  return `${formatCurrency(listing.price)}${listing.listing_type === 'rent' ? '/mo' : ''}`;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

function popupHtml(listing: MapListing) {
  const image = listing.image
    ? `<img src="${escapeHtml(listing.image)}" alt="" style="width:100%;height:96px;object-fit:cover;border-radius:6px;margin-bottom:8px" />`
    : '';
  const price = `${formatCurrency(listing.price)}${listing.listing_type === 'rent' ? ' /month' : ''}`;
  const away = typeof listing.distance_km === 'number'
    ? `<div style="font-size:12px;color:#1d4ed8;font-weight:600">${listing.distance_km.toFixed(1)} km away</div>`
    : '';
  return `
    <div style="width:190px">
      ${image}
      <div style="font-weight:600;line-height:1.2">${escapeHtml(listing.title)}</div>
      <div style="font-weight:700;margin-top:4px">${price}</div>
      <div style="font-size:12px;color:#4b5563">${escapeHtml(listing.sub_city || '')}</div>
      ${away}
      <a href="/properties/${listing.id}" style="display:inline-block;margin-top:6px;font-size:13px;font-weight:600;text-decoration:underline">View listing</a>
    </div>`;
}

/** When several homes share a pin, the pin opens a short list of them. */
function groupPopupHtml(items: MapListing[]) {
  const rows = items
    .slice(0, 8)
    .map(
      (listing) => `<a href="/properties/${listing.id}" style="display:flex;justify-content:space-between;gap:8px;padding:4px 0;font-size:13px;text-decoration:none;color:#111827">
        <span style="font-weight:700;white-space:nowrap">${escapeHtml(shortPrice(listing))}</span>
        <span style="color:#4b5563;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escapeHtml(listing.title)}</span>
      </a>`,
    )
    .join('');
  const more = items.length > 8
    ? `<div style="font-size:12px;color:#6b7280;margin-top:4px">and ${items.length - 8} more</div>`
    : '';
  return `<div style="width:240px"><div style="font-weight:700;margin-bottom:4px">${items.length} homes here</div>${rows}${more}<div style="font-size:12px;color:#6b7280;margin-top:6px">Zoom in to see each home.</div></div>`;
}

const BOX_KEYS = ['min_lat', 'max_lat', 'min_lng', 'max_lng'];
const RADIUS_KEYS = ['near_lat', 'near_lng', 'radius_km'];

function facts(listing: MapListing) {
  const parts: string[] = [];
  if (listing.bedrooms) parts.push(`${listing.bedrooms} bd`);
  if (listing.bathrooms) parts.push(`${listing.bathrooms} ba`);
  if (listing.area_sqm) parts.push(`${listing.area_sqm} m²`);
  return parts.join(' · ');
}

type Group = { ids: string[]; lat: number; lng: number; point: L.Point };

/** Homes that sit within a few pixels of each other become one pin. */
function groupHomes(instance: L.Map, listings: MapListing[]): Group[] {
  const zoom = instance.getZoom();
  const groups: Group[] = [];
  for (const listing of listings) {
    const point = instance.project(L.latLng(listing.lat, listing.lng), zoom);
    const near = groups.find((group) => group.point.distanceTo(point) <= GROUP_PIXELS);
    if (near) near.ids.push(listing.id);
    else groups.push({ ids: [listing.id], lat: listing.lat, lng: listing.lng, point });
  }
  return groups;
}

export default function LeafletMap({ listings, center, zoom, filters, showList = true, plain = false }: MapProps) {
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const router = useRouter();

  const radiusActive = filters.near_lat !== undefined && filters.near_lng !== undefined;
  const startKm = Number(filters.radius_km) > 0 ? Number(filters.radius_km) : 3;
  const [km, setKm] = useState(startKm);
  const [activeId, setActiveId] = useState<string | null>(null);
  // The pins change as the visitor zooms, so the map keeps the zoom level here.
  const [zoomLevel, setZoomLevel] = useState(zoom);

  // One marker for each pin. A pin can hold one home or a group of homes.
  const markers = useRef<Record<string, L.Marker>>({});
  const markerTypes = useRef<Record<string, 'price' | 'group'>>({});
  // Which pin holds each home, so the list can light it up.
  const homePin = useRef<Record<string, string>>({});
  const cards = useRef<Record<string, HTMLAnchorElement | null>>({});
  // The last set of results the map fitted itself to, so a zoom does not reset the view.
  const fittedFor = useRef<string | null>(null);

  // The point the distance is measured from. The visitor moves it by clicking the map.
  const point = useRef<[number, number]>(
    radiusActive ? [Number(filters.near_lat), Number(filters.near_lng)] : center,
  );
  const kmRef = useRef(km);
  kmRef.current = km;
  const pin = useRef<L.CircleMarker | null>(null);
  const circle = useRef<L.Circle | null>(null);
  // The circle shows when the address asks for a distance, or after the visitor moves the pin.
  const showCircle = useRef(radiusActive);

  const drawRadius = useCallback(() => {
    const instance = map.current;
    if (!instance || plain || !showCircle.current) return;
    const [lat, lng] = point.current;
    if (!pin.current) {
      pin.current = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#111827',
        weight: 3,
        fillColor: '#ffffff',
        fillOpacity: 1,
      }).addTo(instance);
    } else {
      pin.current.setLatLng([lat, lng]);
    }
    if (!circle.current) {
      circle.current = L.circle([lat, lng], {
        radius: kmRef.current * 1000,
        color: '#2563eb',
        weight: 2,
        fillColor: '#2563eb',
        fillOpacity: 0.08,
      }).addTo(instance);
    } else {
      circle.current.setLatLng([lat, lng]);
      circle.current.setRadius(kmRef.current * 1000);
    }
  }, [plain]);

  const highlight = useCallback((id: string | null) => {
    const key = id ? homePin.current[id] : undefined;
    for (const [pinKey, marker] of Object.entries(markers.current)) {
      const element = marker.getElement();
      if (!element) continue;
      const on = pinKey === key;
      element.classList.toggle('ab-price-pin-active', on && markerTypes.current[pinKey] === 'price');
      element.classList.toggle('ab-cluster-pin-active', on && markerTypes.current[pinKey] === 'group');
      marker.setZIndexOffset(on ? 1000 : 0);
    }
    setActiveId(id);
  }, []);

  const openHome = useCallback((listing: MapListing) => {
    const instance = map.current;
    if (!instance) return;
    const key = homePin.current[listing.id];
    const marker = key ? markers.current[key] : undefined;
    const isAlone = key ? markerTypes.current[key] === 'price' : true;
    highlight(listing.id);
    if (isAlone && marker) {
      instance.panTo([listing.lat, listing.lng], { animate: true });
      marker.openPopup();
      return;
    }
    // The home sits in a group: zoom in so it gets its own pin.
    if (instance.getZoom() < ZOOM_TO_SPLIT) {
      instance.setView([listing.lat, listing.lng], Math.min(ZOOM_TO_SPLIT, instance.getZoom() + 3));
    } else if (marker) {
      marker.openPopup();
    }
  }, [highlight]);

  // Build the map once. Leaflet owns its own DOM, so a single clean-up keeps it safe.
  useEffect(() => {
    if (!holder.current || map.current) return;
    const instance = L.map(holder.current, { scrollWheelZoom: true }).setView(center, zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(instance);
    map.current = instance;
    setTimeout(() => instance.invalidateSize(), 0);

    instance.on('click', (event: L.LeafletMouseEvent) => {
      if (plain) return;
      showCircle.current = true;
      point.current = [event.latlng.lat, event.latlng.lng];
      drawRadius();
    });

    // Homes that sat together may split apart when the visitor zooms in.
    instance.on('zoomend', () => setZoomLevel(instance.getZoom()));

    drawRadius();

    return () => {
      instance.remove();
      map.current = null;
      pin.current = null;
      circle.current = null;
      markers.current = {};
      markerTypes.current = {};
      homePin.current = {};
      cards.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the circle the same size as the distance box.
  useEffect(() => {
    if (circle.current) circle.current.setRadius(km * 1000);
  }, [km]);

  // The distance box only matters when the circle is on.
  useEffect(() => {
    if (showCircle.current) drawRadius();
  }, [drawRadius]);

  // Follow the point when a link or the back button brings a new one.
  useEffect(() => {
    if (filters.near_lat === undefined || filters.near_lng === undefined) return;
    const next: [number, number] = [Number(filters.near_lat), Number(filters.near_lng)];
    if (next[0] === point.current[0] && next[1] === point.current[1]) return;
    point.current = next;
    showCircle.current = true;
    drawRadius();
    map.current?.panTo(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.near_lat, filters.near_lng]);

  // Show the distance that the address asks for.
  useEffect(() => {
    const asked = Number(filters.radius_km);
    if (asked > 0 /* distance from the address */) setKm(asked);
  }, [filters.radius_km]);

  // Draw the pins again whenever the results change or the visitor zooms.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;

    const byId = new Map(listings.map((listing) => [listing.id, listing]));
    const groups = groupHomes(instance, listings);
    const found: Record<string, L.Marker> = {};
    const types: Record<string, 'price' | 'group'> = {};
    const holder: Record<string, string> = {};

    groups.forEach((group, index) => {
      const key = `pin-${index}`;
      group.ids.forEach((id) => { holder[id] = key; });

      if (group.ids.length === 1) {
        const listing = byId.get(group.ids[0]) as MapListing;
        const icon = L.divIcon({
          className: 'ab-price-pin',
          html: `<span>${priceLabel(listing)}</span>`,
          iconSize: [58, 26],
          iconAnchor: [29, 26],
        });
        found[key] = L.marker([listing.lat, listing.lng], { icon, title: listing.title })
          .bindPopup(popupHtml(listing))
          .on('click', () => {
            setActiveId(listing.id);
            cards.current[listing.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        types[key] = 'price';
        return;
      }

      const homes = group.ids.map((id) => byId.get(id)).filter(Boolean) as MapListing[];
      const icon = L.divIcon({
        className: 'ab-cluster-pin',
        html: `<span>${homes.length}</span>`,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });
      const marker = L.marker([group.lat, group.lng], {
        icon,
        title: `${homes.length} homes here`,
      })
        .bindPopup(groupPopupHtml(homes))
        .on('click', () => {
          const bounds = L.latLngBounds(homes.map((home) => [home.lat, home.lng] as [number, number]));
          if (instance.getZoom() >= ZOOM_TO_SPLIT) return;
          instance.fitBounds(bounds.pad(0.5), { maxZoom: ZOOM_TO_SPLIT });
        });
      found[key] = marker;
      types[key] = 'group';
    });

    markers.current = found;
    markerTypes.current = types;
    homePin.current = holder;

    const layer = L.layerGroup(Object.values(found)).addTo(instance);
    const fitKey = `${listings.map((listing) => listing.id).join(',')}|${radiusActive ? kmRef.current : ''}`;
    const points = listings.map((listing) => [listing.lat, listing.lng] as [number, number]);
    if (fittedFor.current !== fitKey) {
      fittedFor.current = fitKey;
      if (radiusActive && !plain) {
        // Show the whole circle, so the visitor sees the area they searched.
        instance.fitBounds(L.latLng(point.current).toBounds(kmRef.current * 2000), { padding: [20, 20] });
      } else if (points.length > 1) {
        instance.fitBounds(L.latLngBounds(points).pad(0.15));
      } else if (points.length === 1) {
        instance.setView(points[0], Math.max(zoom, 14));
      }
    }

    return () => {
      layer.remove();
      markers.current = {};
      markerTypes.current = {};
      homePin.current = {};
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings, zoomLevel]);

  const searchArea = () => {
    const instance = map.current;
    if (!instance) return;
    const bounds = instance.getBounds();
    const params = new URLSearchParams(filters);
    for (const key of RADIUS_KEYS) params.delete(key);
    params.set('min_lat', bounds.getSouth().toFixed(5));
    params.set('max_lat', bounds.getNorth().toFixed(5));
    params.set('min_lng', bounds.getWest().toFixed(5));
    params.set('max_lng', bounds.getEast().toFixed(5));
    router.push(`/properties/map?${params.toString()}`);
  };

  const searchRadius = () => {
    const params = new URLSearchParams(filters);
    for (const key of BOX_KEYS) params.delete(key);
    const [lat, lng] = point.current;
    params.set('near_lat', lat.toFixed(5));
    params.set('near_lng', lng.toFixed(5));
    params.set('radius_km', String(km));
    router.push(`/properties/map?${params.toString()}`);
  };

  return (
    <div className="flex h-full w-full flex-col md:flex-row">
      <div className="relative h-[300px] w-full shrink-0 md:h-full md:flex-1">
        <div ref={holder} className="h-full w-full" />

        {!plain && (
          <>
            <button
              type="button"
              onClick={searchArea}
              className="absolute left-1/2 top-3 z-[500] -translate-x-1/2 rounded-full border bg-white px-4 py-2 text-sm font-semibold shadow-md hover:bg-gray-50"
            >
              Search this area
            </button>

            <div className="absolute bottom-3 left-3 z-[500] w-[210px] rounded-lg border bg-white p-3 shadow-md">
              <p className="text-xs font-semibold text-gray-700">Distance from the pin</p>
              <p className="mt-1 text-xs text-gray-500">Click the map to move the pin.</p>
              <div className="mt-2 flex items-center gap-2">
                <select
                  aria-label="Distance in kilometres"
                  value={km}
                  onChange={(event) => setKm(Number(event.target.value))}
                  className="w-full rounded-md border p-1.5 text-sm"
                >
                  {RADIUS_CHOICES.map((choice) => (
                    <option key={choice} value={choice}>{choice} km</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={searchRadius}
                className="mt-2 w-full rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
              >
                Search this radius
              </button>
            </div>
          </>
        )}
      </div>

      {showList && (
        <aside className="min-h-0 w-full overflow-y-auto border-t bg-white md:w-[360px] md:shrink-0 md:border-l md:border-t-0">
          {listings.length === 0 ? (
            <p className="p-6 text-sm text-gray-600">
              No homes in this area. Move the map, or make the area bigger.
            </p>
          ) : (
            <ul className="divide-y">
              {listings.map((listing) => (
                <li key={listing.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => highlight(listing.id)}
                    onMouseLeave={() => highlight(null)}
                    onFocus={() => highlight(listing.id)}
                    onClick={() => openHome(listing)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openHome(listing);
                      }
                    }}
                    className={`flex cursor-pointer gap-3 p-3 transition-colors ${
                      activeId === listing.id ? 'bg-blue-50' : 'hover:bg-gray-50'
                    }`}
                  >
                    <div className="relative h-[76px] w-[96px] shrink-0 overflow-hidden rounded bg-gray-100">
                      {listing.images && listing.images.length > 1 ? (
                        <CardGallery images={listing.images} alt={listing.title} compact />
                      ) : listing.image ? (
                        <Image
                          src={imageAtWidth(listing.image, 240, 50)}
                          alt={listing.title}
                          fill
                          sizes="96px"
                          unoptimized={isRemoteImage(listing.image)}
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-gray-400">No image</div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold leading-tight">
                        {formatCurrency(listing.price)}
                        {listing.listing_type === 'rent' && (
                          <span className="text-xs font-normal text-gray-500">/month</span>
                        )}
                      </p>
                      <p className="mt-0.5 truncate text-sm font-medium text-gray-900">{listing.title}</p>
                      <p className="text-xs text-gray-600">
                        {facts(listing) || (listing.property_type ? listing.property_type : 'Home')}
                      </p>
                      <p className="truncate text-xs text-gray-500">{listing.address || listing.sub_city}</p>
                      {typeof listing.distance_km === 'number' && (
                        <p className="text-xs font-semibold text-blue-700">
                          {listing.distance_km.toFixed(1)} km away
                        </p>
                      )}
                      <Link
                        href={`/properties/${listing.id}`}
                        ref={(node) => { cards.current[listing.id] = node; }}
                        className="text-xs font-semibold underline"
                        onMouseEnter={() => highlight(listing.id)}
                      >
                        View home
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </aside>
      )}
    </div>
  );
}
