'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AD_TYPES, AD_SLOTS, adSlotPrice } from '@/lib/utils/ads';
import { AdQueueInfo } from '@/components/advertise/ad-queue-info';

/** Book an ad and pay for it with Chapa, right from the RS dashboard. */
export function RsAdBookingForm({ advertiser, paymentReady }: { advertiser: string; paymentReady: boolean }) {
  const t = useT().rsAdBooking;
  const [slot, setSlot] = useState('sidebar');
  const [adType, setAdType] = useState('banner');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageBusy, setImageBusy] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const price = adSlotPrice(slot);

  const uploadImage = async (file: File | undefined) => {
    if (!file) return;
    setImageError(null);
    if (file.size > 4 * 1024 * 1024) {
      setImageError(t.tooBigPicture);
      return;
    }
    setImageBusy(true);
    const form = new FormData();
    form.set('file', file);
    const res = await fetch('/api/rs/ads/image', { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    setImageBusy(false);
    if (!res.ok) {
      setImageError(json.error || t.couldNotUploadPicture);
      return;
    }
    setImageUrl(json.url);
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (imageBusy) {
      setError(t.waitPicture);
      return;
    }
    if (adType === 'banner' && !imageUrl) {
      setError(t.addBannerPicture);
      return;
    }
    setLoading(true);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch('/api/rs/ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...raw, slot, ad_type: adType, image_url: imageUrl }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoading(false);
      setError(json.error || t.couldNotStartPayment);
      return;
    }
    if (json.checkout_url) {
      window.location.href = json.checkout_url;
      return;
    }
    setLoading(false);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {!paymentReady && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          {t.paymentNotSetUp}
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="rs_ad_type">{t.typeOfAd}</Label>
          <select
            id="rs_ad_type"
            name="ad_type"
            value={adType}
            onChange={(e) => setAdType(e.target.value)}
            className="mt-1 rounded-md border p-2 w-full"
          >
            {AD_TYPES.map((type) => <option key={type.value} value={type.value}>{t.adTypes[type.value]}</option>)}
          </select>
          <p className="mt-1 text-xs text-gray-600">
            {t.adTypeDetails[adType as keyof typeof t.adTypeDetails]}
          </p>
        </div>
        <div>
          <Label htmlFor="rs_ad_slot">{t.whereItShows}</Label>
          <select
            id="rs_ad_slot"
            name="slot"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            className="mt-1 rounded-md border p-2 w-full"
          >
            {AD_SLOTS.map((item) => (
              <option key={item.value} value={item.value}>
                {t.adSlots[item.value]} ({item.price.toLocaleString()} {t.perMonth})
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-600">
            {t.adSlotDetails[slot as keyof typeof t.adSlotDetails]}
          </p>
        </div>
      </div>
      <AdQueueInfo slot={slot} />
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="rs_ad_advertiser">{t.businessName}</Label>
          <Input id="rs_ad_advertiser" name="advertiser" defaultValue={advertiser} required />
        </div>
        <div>
          <Label htmlFor="rs_ad_title">{t.adHeadline}</Label>
          <Input id="rs_ad_title" name="title" required placeholder={t.headlinePlaceholder} />
        </div>
      </div>
      <div>
        <Label htmlFor="rs_ad_body">{t.shortTextOptional}</Label>
        <Textarea id="rs_ad_body" name="body" rows={2} />
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="rs_ad_link">{t.websiteLink}</Label>
          <Input id="rs_ad_link" name="link_url" type="text" inputMode="url" required placeholder={t.websitePlaceholder} />
          <p className="mt-1 text-xs text-gray-600">{t.websiteHint}</p>
        </div>
        <div>
          <Label htmlFor="rs_ad_image">{t.adPicture} {adType === 'banner' ? '' : t.optional}</Label>
          <Input
            ref={imageInput}
            id="rs_ad_image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            disabled={imageBusy}
            onChange={(event) => {
              uploadImage(event.target.files?.[0]);
            }}
            className="bg-white"
          />
          {imageBusy && <p className="mt-1 text-xs text-gray-600">{t.uploadingPicture}</p>}
          {imageUrl && (
            <div className="mt-2 flex items-center gap-3">
              <div className="relative h-16 w-28 overflow-hidden rounded-md border bg-gray-100">
                <Image src={imageUrl} alt={t.adPictureAlt} fill className="object-cover" />
              </div>
              <button
                type="button"
                className="text-xs text-gray-600 underline"
                onClick={() => {
                  setImageUrl('');
                  if (imageInput.current) imageInput.current.value = '';
                }}
              >
                {t.removePicture}
              </button>
            </div>
          )}
          {imageError && <p className="mt-1 text-xs text-red-600">{imageError}</p>}
          <p className="mt-1 text-xs text-gray-600">
            {adType === 'banner' ? t.bannerNeedsPicture : t.pictureOptional}
          </p>
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={loading || !paymentReady}>
          {loading ? t.openingPayment : t.payAndBook.replace('{price}', price.toLocaleString())}
        </Button>
        <span className="text-sm text-gray-600">{t.paymentNote}</span>
      </div>
    </form>
  );
}

/** Pay again for a booking that is still waiting for its payment. */
export function AdPayButton({ adId, price }: { adId: string; price: number }) {
  const t = useT().rsAdBooking;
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
      setError(json.error || t.couldNotStartPayment);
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
        {loading ? t.openingPayment : t.payNow.replace('{price}', price.toLocaleString())}
      </Button>
      {error && <p className="text-xs text-red-600 mt-1">{error}</p>}
    </div>
  );
}
