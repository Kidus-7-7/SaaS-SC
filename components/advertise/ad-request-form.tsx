'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function AdRequestForm({ loggedIn }: { loggedIn: boolean }) {
  const router = useRouter();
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
      setError(json.error || 'Could not send the request.');
      return;
    }
    setDone(true);
    router.refresh();
  };

  if (!loggedIn) {
    return (
      <div className="rounded-lg border p-5 text-sm text-gray-700">
        <a href="/login" className="font-medium underline">Log in</a> or <a href="/signup" className="font-medium underline">create a business account</a> to book a slot.
      </div>
    );
  }

  if (done) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-5 text-sm text-green-900">
        Your ad request is in review. Our team will approve it and contact you about payment.
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-lg border p-5 space-y-3">
      <div>
        <Label htmlFor="advertiser">Business name</Label>
        <Input id="advertiser" name="advertiser" required />
      </div>
      <div>
        <Label htmlFor="title">Ad headline</Label>
        <Input id="title" name="title" required />
      </div>
      <div>
        <Label htmlFor="body">Short text</Label>
        <Textarea id="body" name="body" rows={2} />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="slot">Placement</Label>
          <select id="slot" name="slot" defaultValue="sidebar" className="mt-1 rounded-md border p-2 w-full">
            <option value="home">Home page (12,000 ETB / month)</option>
            <option value="list">Listing pages (9,000 ETB / month)</option>
            <option value="sidebar">Property page sidebar (6,000 ETB / month)</option>
          </select>
        </div>
        <div>
          <Label htmlFor="link_url">Link (optional)</Label>
          <Input id="link_url" name="link_url" placeholder="https://..." />
        </div>
      </div>
      <div>
        <Label htmlFor="image_url">Image link (optional)</Label>
        <Input id="image_url" name="image_url" placeholder="https://images.unsplash.com/..." />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={loading}>{loading ? 'Sending...' : 'Request this slot'}</Button>
    </form>
  );
}
