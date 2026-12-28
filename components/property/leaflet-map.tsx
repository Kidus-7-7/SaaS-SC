'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import L from 'leaflet';
import { formatCurrency } from '@/lib/utils/format';
import { RADIUS_CHOICES } from '@/lib/utils/geo';

export type MapListing = {
  id: string;
  title: string;
  price: number;
  listing_type: string;
  sub_city: string;
  image?: string;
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
};

function priceLabel(listing: MapListing) {
  return listing.listing_type === 'rent'
    ? `${Math.round(listing.price / 1000)}k/mo`
    : `${(listing.price / 1000000).toFixed(1)}M`;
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

const BOX_KEYS = ['min_lat', 'max_lat', 'min_lng', 'max_lng'];
const RADIUS_KEYS = ['near_lat', 'near_lng', 'radius_km'];

export default function LeafletMap({ listings, center, zoom, filters }: MapProps) {
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const router = useRouter();

  const radiusActive = filters.near_lat !== undefined && filters.near_lng !== undefined;
  const startKm = Number(filters.radius_km) > 0 ? Number(filters.radius_km) : 3;
  const [km, setKm] = useState(startKm);

  // The point the distance is measured from. The visitor moves it by clicking the map.
  const point = useRef<[number, number]>(
    radiusActive ? [Number(filters.near_lat), Number(filters.near_lng)] : center,
  );
  const kmRef = useRef(km);
  kmRef.current = km;
  const pin = useRef<L.CircleMarker | null>(null);
  const circle = useRef<L.Circle | null>(null);

  const drawRadius = () => {
    const instance = map.current;
    if (!instance) return;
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
  };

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
      point.current = [event.latlng.lat, event.latlng.lng];
      drawRadius();
    });

    drawRadius();

    return () => {
      instance.remove();
      map.current = null;
      pin.current = null;
      circle.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the circle the same size as the distance box.
  useEffect(() => {
    if (circle.current) circle.current.setRadius(km * 1000);
  }, [km]);

  // Follow the point when a link or the back button brings a new one.
  useEffect(() => {
    if (filters.near_lat === undefined || filters.near_lng === undefined) return;
    const next: [number, number] = [Number(filters.near_lat), Number(filters.near_lng)];
    if (next[0] === point.current[0] && next[1] === point.current[1]) return;
    point.current = next;
    drawRadius();
    map.current?.panTo(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.near_lat, filters.near_lng]);

  // Show the distance that the address asks for.
  useEffect(() => {
    const asked = Number(filters.radius_km);
    if (asked > 0 /* distance from the address */) setKm(asked);
  }, [filters.radius_km]);

  // Draw the pins again whenever the results change.
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;

    const pins: L.Layer[] = listings.map((listing) => {
      const icon = L.divIcon({
        className: 'ab-price-pin',
        html: `<span>${priceLabel(listing)}</span>`,
        iconSize: [58, 26],
        iconAnchor: [29, 26],
      });
      return L.marker([listing.lat, listing.lng], { icon, title: listing.title }).bindPopup(popupHtml(listing));
    });

    const layer = L.layerGroup(pins).addTo(instance);
    if (radiusActive) {
      // Show the whole circle, so the visitor sees the area they searched.
      instance.fitBounds(L.latLng(point.current).toBounds(kmRef.current * 2000), { padding: [20, 20] });
    } else if (pins.length > 1) {
      instance.fitBounds(L.featureGroup(pins).getBounds().pad(0.15));
    } else if (pins.length === 1) {
      instance.setView([listings[0].lat, listings[0].lng], 14);
    }

    return () => {
      layer.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listings]);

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
    <div className="relative h-full w-full">
      <div ref={holder} className="h-full w-full" />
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
          className="mt-2 w-full rounded-md bg-gray-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-gray-800"
        >
          Search this radius
        </button>
      </div>
    </div>
  );
}
