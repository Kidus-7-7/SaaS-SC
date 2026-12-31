'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const SUB_CITIES = [
  'Bole', 'CMC', 'Kirkos', 'Yeka', 'Sarbet', 'Nifas Silk-Lafto', 'Addis Ketema',
  'Gulele', 'Lideta', 'Kolfe Keranio', 'Akaki Kality',
];

export type ListingEditValues = {
  title: string;
  description: string;
  property_type: string;
  listing_type: string;
  price: number;
  bedrooms: number;
  bathrooms: number;
  area_sqm: number;
  address: string;
  sub_city: string;
  city: string;
  features: string[];
};

function groupPrice(value: number) {
  const digits = String(Math.round(value)).replace(/[^0-9]/g, '');
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function ListingEditForm({ id, initial }: { id: string; initial: ListingEditValues }) {
  const t = useT().rsEditListing;
  const router = useRouter();
  const [price, setPrice] = useState(initial.price ? groupPrice(initial.price) : '');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch(`/api/properties/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: raw.title,
        description: raw.description,
        property_type: raw.property_type,
        listing_type: raw.listing_type,
        price: Number(price.replace(/,/g, '')),
        bedrooms: Number(raw.bedrooms || 0),
        bathrooms: Number(raw.bathrooms || 0),
        area_sqm: Number(raw.area_sqm || 0),
        address: raw.address,
        sub_city: raw.sub_city,
        city: raw.city,
        features: String(raw.features || '').split(',').map((item) => item.trim()).filter(Boolean),
      }),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || t.couldNotSave);
      return;
    }
    router.push('/dashboard/rs');
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <Label htmlFor="title">{t.title}</Label>
        <Input id="title" name="title" defaultValue={initial.title} required />
      </div>
      <div>
        <Label htmlFor="description">{t.description}</Label>
        <Textarea id="description" name="description" defaultValue={initial.description} required />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="listing_type">{t.iWantTo}</Label>
          <select id="listing_type" name="listing_type" defaultValue={initial.listing_type} className="mt-1 rounded-md border p-2 w-full">
            <option value="sale">{t.sellProperty}</option>
            <option value="rent">{t.rentProperty}</option>
          </select>
        </div>
        <div>
          <Label htmlFor="property_type">{t.propertyType}</Label>
          <select id="property_type" name="property_type" defaultValue={initial.property_type} className="mt-1 rounded-md border p-2 w-full">
            <option value="apartment">{t.typeApartment}</option>
            <option value="house">{t.typeHouse}</option>
            <option value="villa">{t.typeVilla}</option>
            <option value="commercial">{t.typeCommercial}</option>
            <option value="land">{t.typeLand}</option>
          </select>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <Label htmlFor="price">{t.price}</Label>
          <Input
            id="price"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="1,500,000"
            value={price}
            onChange={(event) => {
              const digits = event.target.value.replace(/[^0-9]/g, '').slice(0, 15);
              setPrice(digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
            }}
            required
          />
          <p className="mt-1 text-xs text-gray-500">{price ? `${t.priceShown} ${price}` : t.priceHint}</p>
        </div>
        <div>
          <Label htmlFor="area_sqm">{t.area}</Label>
          <Input id="area_sqm" name="area_sqm" type="number" min={0} defaultValue={initial.area_sqm} />
        </div>
        <div>
          <Label htmlFor="bedrooms">{t.bedrooms}</Label>
          <Input id="bedrooms" name="bedrooms" type="number" min={0} defaultValue={initial.bedrooms} />
        </div>
        <div>
          <Label htmlFor="bathrooms">{t.bathrooms}</Label>
          <Input id="bathrooms" name="bathrooms" type="number" min={0} defaultValue={initial.bathrooms} />
        </div>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <Label htmlFor="address">{t.address}</Label>
          <Input id="address" name="address" defaultValue={initial.address} />
        </div>
        <div>
          <Label htmlFor="sub_city">{t.subCity}</Label>
          <select id="sub_city" name="sub_city" defaultValue={initial.sub_city || 'Bole'} className="mt-1 rounded-md border p-2 w-full">
            {SUB_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
        </div>
        <div>
          <Label htmlFor="city">{t.city}</Label>
          <Input id="city" name="city" defaultValue={initial.city} />
        </div>
      </div>
      <div>
        <Label htmlFor="features">{t.features}</Label>
        <Input id="features" name="features" defaultValue={initial.features.join(', ')} />
        <p className="mt-1 text-xs text-gray-500">{t.featuresHint}</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={loading}>{loading ? t.saving : t.saveChanges}</Button>
        <Button type="button" variant="outline" onClick={() => router.push('/dashboard/rs')}>{t.cancel}</Button>
      </div>
    </form>
  );
}
