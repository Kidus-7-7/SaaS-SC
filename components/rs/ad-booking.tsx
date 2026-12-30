'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AD_TYPES, AD_SLOTS, adSlotPrice } from '@/lib/utils/ads';

/** Book an ad and pay for it with Chapa, right from the RS dashboard. */
export function RsAdBookingForm({ advertiser, paymentReady }: { advertiser: string; paymentReady: boolean }) {
  const [slot, setSlot] = useState('sidebar');
  const [adType, setAdType] = useState('banner');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const price = adSlotPrice(slot);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch('/api/rs/ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...raw, slot, ad_type: adType }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoading(false);
      setError(json.error || 'Could not start the payment.');
      return;
    }
    if (json.checkout_url) {
      window.location.href = json.checkout_url;
      return;
    }
    setLoading(false);
  };

  if (!paymentReady) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Online payment is not set up on this server yet. Ask the site owner to add CHAPA_SECRET_KEY and
        CHAPA_WEBHOOK_SECRET on the server, then come back to pay here.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="rs_ad_type">Type of ad</Label>
          <select
            id="rs_ad_type"
            name="ad_type"
            value={adType}
            onChange={(e) => setAdType(e.target.value)}
            className="mt-1 rounded-md border p-2 w-full"
          >
            {AD_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
          </select>
          <p className="mt-1 text-xs text-gray-600">
            {AD_TYPES.find((type) => type.value === adType)?.detail}
          </p>
        </div>
        <div>
          <Label htmlFor="rs_ad_slot">Where it shows</Label>
          <select
            id="rs_ad_slot"
            name="slot"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            className="mt-1 rounded-md border p-2 w-full"
          >
            {AD_SLOTS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label} ({item.price.toLocaleString()} ETB / month)
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-600">
            {AD_SLOTS.find((item) => item.value === slot)?.detail}
          </p>
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="rs_ad_advertiser">Business name</Label>
          <Input id="rs_ad_advertiser" name="advertiser" defaultValue={advertiser} required />
        </div>
        <div>
          <Label htmlFor="rs_ad_title">Ad headline</Label>
          <Input id="rs_ad_title" name="title" required placeholder="New apartments in Bole, ready to move in" />
        </div>
      </div>
      <div>
        <Label htmlFor="rs_ad_body">Short text (optional)</Label>
        <Textarea id="rs_ad_body" name="body" rows={2} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="rs_ad_link">Link (optional)</Label>
          <Input id="rs_ad_link" name="link_url" placeholder="https://..." />
        </div>
        <div>
          <Label htmlFor="rs_ad_image">Image link {adType === 'banner' ? '' : '(optional)'}</Label>
          <Input id="rs_ad_image" name="image_url" required={adType === 'banner'} placeholder="https://images.unsplash.com/..." />
          {adType === 'banner' && <p className="mt-1 text-xs text-gray-600">A banner image ad needs a picture link.</p>}
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={loading}>
          {loading ? 'Opening payment...' : `Pay ${price.toLocaleString()} ETB and book`}
        </Button>
        <span className="text-sm text-gray-600">One month, paid with Chapa (Telebirr, CBE Birr, M-Pesa or a card).</span>
      </div>
    </form>
  );
}

/** Pay again for a booking that is still waiting for its payment. */
export function AdPayButton({ adId, price }: { adId: string; price: number }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pay = async () => {
    setLoading(true);
    setError(null);
    const res = await fetch('/api/rs/ads/pay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ad_id: adId }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoading(false);
      setError(json.error || 'Could not start the payment.');
      return;
    }
    if (json.checkout_url) {
      window.location.href = json.checkout_url;
      return;
    }
    setLoading(false);
  };

  return (
    <div>
      <Button size="sm" onClick={pay} disabled={loading}>
        {loading ? 'Opening payment...' : `Pay ${price.toLocaleString()} ETB now`}
      </Button>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
