'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function ListingActions({ propertyId, status }: { propertyId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const update = async (next: string) => {
    setBusy(true);
    await fetch(`/api/properties/${propertyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    setBusy(false);
    router.refresh();
  };

  const remove = async () => {
    if (!confirm('Delete this listing? This cannot be undone.')) return;
    setBusy(true);
    await fetch(`/api/properties/${propertyId}`, { method: 'DELETE' });
    setBusy(false);
    router.refresh();
  };

  return (
    <div className="flex flex-wrap gap-2">
      {status !== 'available' && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => update('available')}>Publish</Button>
      )}
      {status === 'available' && (
        <>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => update('sold')}>Mark as sold</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => update('rented')}>Mark as rented</Button>
        </>
      )}
      <Button size="sm" variant="destructive" disabled={busy} onClick={remove}>Delete</Button>
    </div>
  );
}
