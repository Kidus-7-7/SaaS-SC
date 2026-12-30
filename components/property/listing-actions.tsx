'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function ListingActions({
  propertyId,
  status,
  canPublish = true,
}: {
  propertyId: string;
  status: string;
  /** Only an admin may set a listing live. RS accounts edit the listing and wait for admin review. */
  canPublish?: boolean;
}) {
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
      {canPublish && status !== 'available' && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => update('available')}>Publish</Button>
      )}
      {!canPublish && status === 'rejected' && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => update('pending')}>Resubmit for review</Button>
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
