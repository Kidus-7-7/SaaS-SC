'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { ADDIS_CENTER } from '@/lib/utils/geo';
import { useT } from '@/components/language-provider';

export type Point = { lat: number; lng: number };

export type PinPickerProps = {
  value: Point | null;
  onChange: (point: Point) => void;
  /** Where to look when the listing has no point yet. */
  center: Point;
};

const pinIcon = L.divIcon({
  className: 'ab-pin-picker-pin',
  html: '<div style="width:26px;height:26px;border-radius:999px;background:#111827;border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.4)"></div>',
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

/**
 * A small map where the person who posts a home puts the exact point.
 * The point is the real place of the home, so the search map is correct.
 */
export default function PinPicker({ value, onChange, center }: PinPickerProps) {
  const t = useT().sell;
  const holder = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const [spot, setSpot] = useState<Point>(value || center);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const placeMarker = (point: Point, moveMap = false) => {
    const instance = map.current;
    if (!instance) return;
    setSpot(point);
    if (marker.current) marker.current.setLatLng([point.lat, point.lng]);
    else marker.current = L.marker([point.lat, point.lng], { icon: pinIcon, draggable: true }).addTo(instance);
    marker.current.off('dragend');
    marker.current.on('dragend', () => {
      const next = marker.current?.getLatLng();
      if (next) {
        const moved = { lat: Number(next.lat.toFixed(6)), lng: Number(next.lng.toFixed(6)) };
        setSpot(moved);
        onChange(moved);
      }
    });
    if (moveMap) instance.setView([point.lat, point.lng], 15);
  };

  useEffect(() => {
    if (!holder.current || map.current) return;
    const instance = L.map(holder.current, { scrollWheelZoom: false }).setView(
      [spot.lat, spot.lng],
      14,
    );
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(instance);
    map.current = instance;
    setTimeout(() => instance.invalidateSize(), 0);

    instance.on('click', (event: L.LeafletMouseEvent) => {
      const point = { lat: Number(event.latlng.lat.toFixed(6)), lng: Number(event.latlng.lng.toFixed(6)) };
      placeMarker(point);
      onChange(point);
    });

    placeMarker(spot);
    onChange(spot);

    return () => {
      instance.remove();
      map.current = null;
      marker.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow the sub city when the person picks another one.
  useEffect(() => {
    if (value) return;
    map.current?.setView([center.lat, center.lng], 14);
    placeMarker(center);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [center.lat, center.lng]);

  const findPlace = async () => {
    const text = query.trim();
    if (!text) return;
    setSearching(true);
    setMessage(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=et&q=${encodeURIComponent(`${text}, Addis Ababa`)}`;
      const response = await fetch(url, { headers: { accept: 'application/json' } });
      const rows = (await response.json()) as Array<{ lat: string; lon: string }>;
      if (!rows.length) {
        setMessage(t.pinNoPlace);
        return;
      }
      const point = { lat: Number(rows[0].lat), lng: Number(rows[0].lon) };
      placeMarker(point, true);
      onChange(point);
      setMessage(t.pinFound);
    } catch {
      setMessage(t.pinFailed);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              void findPlace();
            }
          }}
          placeholder={t.pinFindPlaceholder}
          className="w-full rounded-md border p-2 text-sm"
          aria-label={t.pinFindAria}
        />
        <button
          type="button"
          onClick={findPlace}
          disabled={searching}
          className="shrink-0 rounded-md border px-3 py-2 text-sm font-semibold hover:bg-gray-50 disabled:opacity-60"
        >
          {searching ? t.pinLooking : t.pinFindButton}
        </button>
      </div>

      <div className="mt-2 h-[300px] overflow-hidden rounded-md border">
        <div ref={holder} className="h-full w-full" />
      </div>

      <p className="mt-1 text-xs text-gray-500">
        {t.pinHint}
        {spot ? ` ${t.pinPoint} ${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}` : ''}
      </p>
      {message && <p className="mt-1 text-xs text-gray-700">{message}</p>}

      <input type="hidden" name="latitude" value={spot ? spot.lat : ''} />
      <input type="hidden" name="longitude" value={spot ? spot.lng : ''} />
    </div>
  );
}
