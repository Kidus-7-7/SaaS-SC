import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  createSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
  setSavedSearchAlerts,
  type SavedSearchFilters,
} from '@/lib/db';
import { logActivity } from '@/lib/activity';

const TEXT_KEYS = ['listing_type', 'sub_city', 'property_type', 'q'] as const;
const NUMBER_KEYS = ['min_price', 'max_price', 'bedrooms', 'bathrooms', 'min_lat', 'max_lat', 'min_lng', 'max_lng', 'near_lat', 'near_lng', 'radius_km'] as const;

/** Keep only the filters we know, and only when they have a value. */
function cleanFilters(input: unknown): SavedSearchFilters {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const filters: SavedSearchFilters = {};
  for (const key of TEXT_KEYS) {
    const value = typeof raw[key] === 'string' ? String(raw[key]).trim() : '';
    if (value) filters[key] = value.slice(0, 80);
  }
  for (const key of NUMBER_KEYS) {
    const value = Number(raw[key]);
    if (raw[key] !== undefined && raw[key] !== '' && Number.isFinite(value)) filters[key] = value;
  }
  return filters;
}

function nameFor(filters: SavedSearchFilters) {
  const parts: string[] = [];
  if (filters.listing_type === 'rent') parts.push('Rent');
  else if (filters.listing_type === 'buy') parts.push('Buy');
  if (filters.property_type) parts.push(filters.property_type);
  if (filters.sub_city) parts.push(`in ${filters.sub_city}`);
  if (filters.bedrooms) parts.push(`${filters.bedrooms}+ beds`);
  if (filters.bathrooms) parts.push(`${filters.bathrooms}+ baths`);
  if (filters.max_price) parts.push(`under ${filters.max_price}`);
  if (filters.q) parts.push(`"${filters.q}"`);
  if (filters.min_lat !== undefined) parts.push('on the map area');
  if (filters.radius_km !== undefined) parts.push(`within ${filters.radius_km} km of a point`);
  return parts.join(' ') || 'Any home in Addis Ababa';
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to see your saved searches.' }, { status: 401 });
  return NextResponse.json({ searches: listSavedSearches(user.id) });
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to save a search.' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const filters = cleanFilters(body.filters);
  if (Object.keys(filters).length === 0) {
    return NextResponse.json({ error: 'Add at least one filter before you save the search.' }, { status: 400 });
  }

  const name = String(body.name || '').trim() || nameFor(filters);
  const search = createSavedSearch(user.id, name, filters);
  logActivity(user, { action: 'create', entity: 'saved_search', entityId: (search as any)?.id, summary: `Saved the search "${name}"` });
  return NextResponse.json({ search }, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to change your saved searches.' }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const id = String(body.id || '');
  if (!id) return NextResponse.json({ error: 'Missing search id.' }, { status: 400 });
  const ok = setSavedSearchAlerts(user.id, id, Boolean(body.alerts_on));
  if (!ok) return NextResponse.json({ error: 'Search not found.' }, { status: 404 });
  logActivity(user, { action: 'update', entity: 'saved_search', entityId: id, summary: `Turned saved-search alerts ${body.alerts_on ? 'on' : 'off'}` });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in to delete a saved search.' }, { status: 401 });

  const id = new URL(request.url).searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Missing search id.' }, { status: 400 });
  const ok = deleteSavedSearch(user.id, id);
  if (!ok) return NextResponse.json({ error: 'Search not found.' }, { status: 404 });
  logActivity(user, { action: 'delete', entity: 'saved_search', entityId: id, summary: 'Deleted a saved search' });
  return NextResponse.json({ ok: true });
}
