'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AD_TYPES, AD_SLOTS } from '@/lib/utils/ads';
import { AdQueueInfo } from '@/components/advertise/ad-queue-info';

export function AdRequestForm({
  loggedIn,
  allowed,
  rsPending = false,
}: {
  loggedIn: boolean;
  allowed: boolean;
  rsPending?: boolean;
}) {
  const router = useRouter();
  const t = useT().advertise;
  const ta = useT().rsAdBooking;
  const [adType, setAdType] = useState('');
  const [slot, setSlot] = useState('sidebar');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const body = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch('/api/ads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const json = await res.json();
    setLoading(false);
    if (!res.ok) {
      setError(json.error || t.couldNotSendRequest);
      return;
    }
    setDone(true);
    router.refresh();
  };

  if (!loggedIn) {
    return (
      <div className="rounded-lg border p-5 text-sm text-gray-700">
        <a href="/login" className="font-medium underline">{t.logInOrCreate}</a>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="rounded-lg border p-5 text-sm text-gray-700">
        {rsPending ? (
          <>
            {t.rsPendingMsg}{' '}
            <a href="/dashboard/rs" className="font-medium underline">{t.openRsDashboardLink}</a>.
          </>
        ) : (
          <>
            {t.onlyApproved}{' '}
            <a href="/signup" className="font-medium underline">{t.signUpAsRs}</a>.
          </>
        )}
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-5 text-sm text-green-900">
{t.requestInReview}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-lg border p-5 space-y-3">
      <div>
        <Label htmlFor="ad_type">{t.typeOfAd}</Label>
        <select
          id="ad_type"
          name="ad_type"
          required
          value={adType}
          onChange={(e) => setAdType(e.target.value)}
          className="mt-1 rounded-md border p-2 w-full"
        >
          <option value="">{t.chooseType}</option>
          {AD_TYPES.map((type) => <option key={type.value} value={type.value}>{ta.adTypes[type.value]}</option>)}
        </select>
        <p className="mt-1 text-xs text-gray-600">
          {adType ? ta.adTypeDetails[adType as keyof typeof ta.adTypeDetails] : t.chooseType}
        </p>
      </div>
      <div>
        <Label htmlFor="advertiser">{t.businessName}</Label>
        <Input id="advertiser" name="advertiser" required />
      </div>
      <div>
        <Label htmlFor="title">{t.adHeadline}</Label>
        <Input id="title" name="title" required />
      </div>
      <div>
        <Label htmlFor="body">{t.shortText}</Label>
        <Textarea id="body" name="body" rows={2} />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="slot">{t.placement}</Label>
          <select
            id="slot"
            name="slot"
            value={slot}
            onChange={(e) => setSlot(e.target.value)}
            className="mt-1 rounded-md border p-2 w-full"
          >
            {AD_SLOTS.map((item) => (
              <option key={item.value} value={item.value}>
                {ta.adSlots[item.value]} ({item.price.toLocaleString()} {ta.perMonth})
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="link_url">{t.websiteLink}</Label>
          <Input id="link_url" name="link_url" type="text" inputMode="url" required placeholder={t.websitePlaceholder} />
          <p className="mt-1 text-xs text-gray-600">{t.websiteHint}</p>
        </div>
      </div>
      <AdQueueInfo slot={slot} />
      <div>
        <Label htmlFor="image_url">{t.imageLink} {adType === 'banner' ? '' : ta.optional}</Label>
        <Input id="image_url" name="image_url" required={adType === 'banner'} placeholder="https://images.unsplash.com/..." />
        {adType === 'banner' && <p className="mt-1 text-xs text-gray-600">{t.bannerNeedsPicture}</p>}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={loading}>{loading ? t.sending : t.requestSlot}</Button>
    </form>
  );
}
