import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { getProperty, setPropertyStatus, deleteProperty, toggleSaved, updatePropertyFields } from '@/lib/db';
import { logActivity } from '@/lib/activity';

const PROPERTY_TYPES = ['apartment', 'house', 'villa', 'commercial', 'land'];
const LISTING_TYPES = ['sale', 'rent'];

const HIDDEN_STATUS = ['pending', 'rejected'];

/** A listing waiting for review, or not approved, is visible only to its owner and an admin. */
function canSeeHidden(user: { id: string; role: string } | null, property: Record<string, any>) {
  return Boolean(user && (user.role === 'admin' || user.id === property.owner_id || user.id === property.agent_id));
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const property = getProperty(id);
  if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  const user = await getSessionUser();
  if (HIDDEN_STATUS.includes(String(property.status))) {
    if (!canSeeHidden(user, property)) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  }
  // Reading private listing data by the owner or an admin goes to the System log.
  if (canSeeHidden(user, property)) {
    logActivity(user, { action: 'read', entity: 'property', entityId: id, summary: `Viewed the listing "${property.title}"` });
  }
  return NextResponse.json(property);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { id } = await params;
  const property = getProperty(id);

  if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  const isAdmin = user.role === 'admin';
  const owns = property.owner_id === user.id || property.agent_id === user.id;

  const body = await request.json();
  if (body.action === 'save') {
    const saved = toggleSaved(user.id, id);
    logActivity(user, {
      action: saved ? 'create' : 'delete',
      entity: 'saved_listing',
      entityId: id,
      summary: saved ? `Saved the listing "${property.title}"` : `Removed the listing "${property.title}" from saved listings`,
    });
    return NextResponse.json({ saved });
  }

  if (!owns && !isAdmin) return NextResponse.json({ error: 'This is not your listing.' }, { status: 403 });

  // Edit the details of a listing. The owner and an admin may do this.
  const editable = [
    'title', 'description', 'property_type', 'listing_type', 'price',
    'bedrooms', 'bathrooms', 'area_sqm', 'address', 'sub_city', 'city', 'features',
  ];
  if (editable.some((key) => key in body)) {
    const fields: Parameters<typeof updatePropertyFields>[1] = {};
    if (typeof body.title === 'string') {
      const title = body.title.trim();
      if (!title) return NextResponse.json({ error: 'Enter a title.' }, { status: 400 });
      fields.title = title;
    }
    if (typeof body.description === 'string') {
      const description = body.description.trim();
      if (!description) return NextResponse.json({ error: 'Enter a description.' }, { status: 400 });
      fields.description = description;
    }
    if (typeof body.property_type === 'string') {
      if (!PROPERTY_TYPES.includes(body.property_type)) {
        return NextResponse.json({ error: 'Choose a valid property type.' }, { status: 400 });
      }
      fields.property_type = body.property_type;
    }
    if (typeof body.listing_type === 'string') {
      if (!LISTING_TYPES.includes(body.listing_type)) {
        return NextResponse.json({ error: 'Choose a valid listing type.' }, { status: 400 });
      }
      fields.listing_type = body.listing_type;
    }
    if (body.price !== undefined) {
      const price = Number(body.price);
      if (!Number.isFinite(price) || price <= 0) {
        return NextResponse.json({ error: 'Enter a price above 0.' }, { status: 400 });
      }
      fields.price = price;
    }
    for (const key of ['bedrooms', 'bathrooms', 'area_sqm'] as const) {
      if (body[key] !== undefined) {
        const value = Number(body[key]);
        if (!Number.isFinite(value) || value < 0) {
          return NextResponse.json({ error: `The ${key.replace('_', ' ')} must be 0 or more.` }, { status: 400 });
        }
        fields[key] = value;
      }
    }
    for (const key of ['address', 'sub_city', 'city'] as const) {
      if (typeof body[key] === 'string') fields[key] = body[key].trim();
    }
    if (Array.isArray(body.features)) {
      fields.features = body.features.map((item: unknown) => String(item).trim()).filter(Boolean);
    }
    const updated = updatePropertyFields(id, fields);
    logActivity(user, {
      action: 'update',
      entity: 'property',
      entityId: id,
      summary: `Updated the listing "${updated?.title || property.title}"`,
      detail: `Changed: ${Object.keys(fields).join(', ')}`,
    });
    return NextResponse.json({ property: updated });
  }

  const status = String(body.status || '');
  if (!['available', 'sold', 'rented', 'pending'].includes(status)) {
    return NextResponse.json({ error: 'Unknown status.' }, { status: 400 });
  }
  // Only an admin can put a listing live. An owner may mark a live listing sold or rented,
  // and may send a rejected listing back for review, but never publish it alone.
  if (!isAdmin) {
    const ownerMaySet =
      (property.status === 'available' && (status === 'sold' || status === 'rented')) ||
      (property.status === 'rejected' && status === 'pending');
    if (!ownerMaySet) {
      return NextResponse.json(
        {
          error:
            status === 'available'
              ? 'Only an admin can publish a listing. Save your changes and wait for admin review.'
              : 'You cannot set this listing to that status.',
        },
        { status: 403 },
      );
    }
  }
  logActivity(user, {
    action: 'update',
    entity: 'property',
    entityId: id,
    summary: `Changed the listing "${property.title}" to ${status}`,
    detail: `Status changed from ${property.status} to ${status}.`,
  });
  return NextResponse.json({ property: setPropertyStatus(id, status) });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: 'Log in first.' }, { status: 401 });
  const { id } = await params;
  const property = getProperty(id);
  if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  if (property.owner_id !== user.id && user.role !== 'admin') {
    return NextResponse.json({ error: 'This is not your listing.' }, { status: 403 });
  }
  deleteProperty(id);
  logActivity(user, { action: 'delete', entity: 'property', entityId: id, summary: `Deleted the listing "${property.title}"` });
  return NextResponse.json({ ok: true });
}
