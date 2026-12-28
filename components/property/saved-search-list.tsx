'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Bell, BellOff, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { SavedSearch } from '@/lib/db';

function searchUrl(search: SavedSearch) {
  const filters = search.filters;
  if (filters.min_lat !== undefined || filters.radius_km !== undefined) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) params.set(key, String(value));
    return `/properties/map?${params.toString()}`;
  }
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key === 'listing_type') continue;
    params.set(key, String(value));
  }
  const type = filters.listing_type === 'rent' ? 'rent' : 'buy';
  const query = params.toString();
  return `/properties/list/${type}${query ? `?${query}` : ''}`;
}

export function SavedSearchList({ searches }: { searches: SavedSearch[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);

  const change = async (search: SavedSearch, body: Record<string, unknown>, method: 'PATCH' | 'DELETE') => {
    setBusy(search.id);
    try {
      const url = method === 'DELETE' ? `/api/saved-searches?id=${search.id}` : '/api/saved-searches';
      await fetch(url, {
        method,
        headers: { 'content-type': 'application/json' },
        body: method === 'PATCH' ? JSON.stringify(body) : undefined,
      });
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  if (searches.length === 0) {
    return (
      <p className="text-sm text-gray-600">
        No saved search yet. Open the buy or rent list, set filters, then press <strong>Save this search</strong>.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {searches.map((search) => (
        <div key={search.id} className="rounded-lg border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="min-w-0">
            <Link href={searchUrl(search)} className="font-medium hover:underline">{search.name}</Link>
            <p className="text-sm text-gray-600">
              {search.new_matches > 0
                ? `${search.new_matches} new ${search.new_matches === 1 ? 'match' : 'matches'}`
                : 'No new match yet'}
              {' · '}
              {search.alerts_on ? 'Email alerts on' : 'Email alerts off'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href={searchUrl(search)} className="text-sm font-medium underline">See results</Link>
            <Button
              variant="outline"
              size="sm"
              disabled={busy === search.id}
              onClick={() => change(search, { id: search.id, alerts_on: !search.alerts_on }, 'PATCH')}
            >
              {search.alerts_on ? <BellOff className="mr-2 h-4 w-4" /> : <Bell className="mr-2 h-4 w-4" />}
              {search.alerts_on ? 'Turn alerts off' : 'Turn alerts on'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={busy === search.id}
              onClick={() => change(search, {}, 'DELETE')}
            >
              <Trash2 className="h-4 w-4" />
              <span className="sr-only">Delete search</span>
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
