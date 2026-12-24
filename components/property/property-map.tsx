'use client';

import dynamic from 'next/dynamic';
import type { MapProps } from './leaflet-map';

// The map needs the browser, so it loads only in the browser.
const LeafletMap = dynamic(() => import('./leaflet-map'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-gray-100 text-sm text-gray-500">
      Loading the map...
    </div>
  ),
});

export function PropertyMap(props: MapProps) {
  return <LeafletMap {...props} />;
}
