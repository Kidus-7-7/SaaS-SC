import { NextResponse } from 'next/server';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { createProperty, listProperties } from '@/lib/db';
import { saveImageBuffer } from '@/lib/uploads';
import { logActivity } from '@/lib/activity';
import { maintenanceForRequest, flagEnabled } from '@/lib/ops/settings';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const num = (key: string) => (searchParams.get(key) ? Number(searchParams.get(key)) : undefined);
  const properties = listProperties({
    listingType: searchParams.get('listing_type') || undefined,
    propertyType: searchParams.get('property_type') || undefined,
    subCity: searchParams.get('sub_city') || undefined,
    q: searchParams.get('q') || undefined,
    minPrice: num('min_price'),
    maxPrice: num('max_price'),
    bedrooms: num('bedrooms'),
    minLat: num('min_lat'),
    maxLat: num('max_lat'),
    minLng: num('min_lng'),
    maxLng: num('max_lng'),
    nearLat: num('near_lat'),
    nearLng: num('near_lng'),
    radiusKm: num('radius_km'),
    sort: searchParams.get('sort') || undefined,
  });
  return NextResponse.json({ properties });
}

async function saveImages(files: File[]) {
  const urls: string[] = [];
  for (const file of files) {
    if (!file || file.size === 0) continue;
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    urls.push(saveImageBuffer(Buffer.from(await file.arrayBuffer()), ext));
  }
  return urls;
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  const maintenance = maintenanceForRequest(request, user?.role);
  if (maintenance) return NextResponse.json({ error: maintenance }, { status: 503 });
  if (!user) return NextResponse.json({ error: 'Log in to publish a listing.' }, { status: 401 });
  if (!canPublishAds(user)) {
    const waiting = user.role === 'rs';
    return NextResponse.json(
      {
        error: waiting
          ? 'Your Real Estate (RS) account is waiting for admin approval. You can publish ads after an admin approves it.'
          : 'Only approved Real Estate (RS) company accounts and admins can publish ads. Sign up as a Real Estate company to post listings.',
      },
      { status: 403 },
    );
  }

  if (!flagEnabled('listing_uploads')) {
    return NextResponse.json({ error: 'New listing uploads are paused by the administrator. Please try again later.' }, { status: 403 });
  }

  const form = await request.formData();
  const text = (key: string) => String(form.get(key) || '').trim();
  const num = (key: string) => (text(key) ? Number(text(key)) : 0);

  const title = text('title');
  const description = text('description');
  const property_type = text('property_type');
  const listing_type = text('listing_type');
  const price = num('price');

  if (!title || !description || !property_type || !listing_type || !price) {
    return NextResponse.json({ error: 'Title, description, type, listing type and price are required.' }, { status: 400 });
  }

  const files = form.getAll('images').filter((f): f is File => f instanceof File);
  const urls = await saveImages(files);
  const tourRaw = text('tour_url');
  let tour_url: string | undefined;
  if (tourRaw) {
    const idMatch = tourRaw.match(/(?:youtu\.be\/|v=)([\w-]{11})/);
    tour_url = idMatch ? `https://www.youtube.com/embed/${idMatch[1]}` : tourRaw;
  }

  // The 3D walkthrough: one 360 photo for each room, all taken with a phone.
  const roomFiles = form.getAll('tour_images').filter((f): f is File => f instanceof File && f.size > 0).slice(0, 8);
  const roomUrls = await saveImages(roomFiles);
  let roomNames: string[] = [];
  try {
    const parsed = JSON.parse(text('tour_rooms') || '[]');
    if (Array.isArray(parsed)) roomNames = parsed.map((room) => String(room?.name || '').slice(0, 40));
  } catch {
    roomNames = [];
  }
  const tour_rooms = roomUrls.map((url, index) => ({ name: roomNames[index] || `Room ${index + 1}`, url }));

  const features = text('features').split(',').map((f) => f.trim()).filter(Boolean);
  const property = createProperty({
    title, description, property_type, listing_type, price,
    bedrooms: num('bedrooms'), bathrooms: num('bathrooms'), area_sqm: num('area_sqm'),
    address: text('address'), sub_city: text('sub_city'), city: text('city') || 'Addis Ababa',
    features, images: urls, tour_url, tour_rooms, owner_id: user.id,
    // The exact point the owner put on the map. Empty means the centre of the sub city.
    latitude: Number(text('latitude')) || undefined,
    longitude: Number(text('longitude')) || undefined,
    featured: user.role === 'rs' || user.role === 'admin',
  });

  if (property) {
    logActivity(user, {
      action: 'create',
      entity: 'property',
      entityId: property.id,
      summary: `Created the listing "${property.title}"`,
      detail: `${property.listing_type || ''} ${property.property_type || ''} in ${property.sub_city || ''} · ETB ${property.price}`.trim(),
    });
  }
  return NextResponse.json({ property });
}
