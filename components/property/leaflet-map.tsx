'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import L from 'leaflet';
import { formatCurrency } from '@/lib/utils/format';

export type MapListing = {
  id: string;
  title: string;
  price: number;
  listing_type: string;
  sub_city: string;
  image?: string;
  lat: number;
  lng: number;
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
  return `
    <div style="width:190px">
      ${image}
      <div style="font-weight:600;line-height:1.2">${escapeHtml(listing.title)}</div>
      <div style="font-weight:700;margin-top:4px">${price}</div>
      <div style="font-size:12px;color:#4b5563">${escapeHtml(listing.sub_city || '')}</div>
      <a href="/properties/${listing.id}" style="display:inline-block;margin-top:6px;font-size:13px;font-weight:600;text-decoration:underline">View listing</a>
    </div>`;
}

export default function LeafletMap({ listings, center, zoom, filters }: MapProps) {
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const router = useRouter();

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

    return () => {
      instance.remove();
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
    if (pins.length > 1) {
      instance.fitBounds(L.featureGroup(pins).getBounds().pad(0.15));
    } else if (pins.length === 1) {
      instance.setView([listings[0].lat, listings[0].lng], 14);
    }

    return () => {
      layer.remove();
    };
  }, [listings]);

  const searchArea = () => {
    const instance = map.current;
    if (!instance) return;
    const bounds = instance.getBounds();
    const params = new URLSearchParams(filters);
    params.set('min_lat', bounds.getSouth().toFixed(5));
    params.set('max_lat', bounds.getNorth().toFixed(5));
    params.set('min_lng', bounds.getWest().toFixed(5));
    params.set('max_lng', bounds.getEast().toFixed(5));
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
    </div>
  );
}
