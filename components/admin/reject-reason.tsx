'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';

/**
 * Reject an RS account or a listing. The admin must write a reason.
 * The owner gets the reason by email and in the dashboard notice.
 */
export function RejectWithReason({
  id,
  action,
  entity,
  name,
}: {
  id: string;
  action: 'reject_rs' | 'reject_listing';
  entity: 'RS account' | 'listing';
  name: string;
}) {
  const router = useRouter();
  const t = useT().admin;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = () => {
    setReason('');
    setError('');
    setOpen(true);
  };

  const send = async () => {
    if (reason.trim().length < 5) {
      setError(t.rejectReasonMin);
      return;
    }
    setBusy(true);
    setError('');
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id, reason: reason.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || t.couldNotSaveRejection);
      return;
    }
    setOpen(false);
    router.refresh();
  };

  return (
    <>
      <Button size="sm" variant="destructive" onClick={start}>
        {t.reject}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Reject ${entity} ${name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-lg bg-white p-5 text-left shadow-xl">
            <h3 className="text-lg font-bold">{t.rejectThis} {entity}?</h3>
            <p className="text-sm text-gray-700">
              <strong>{name}</strong> {t.willNotGoLive}
            </p>
            <label className="block text-sm font-medium" htmlFor={`reject-reason-${id}`}>
              {t.reasonForRejection}
            </label>
            <textarea
              id={`reject-reason-${id}`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              placeholder={
                entity === 'RS account' ? t.placeholderRs : t.placeholderListing
              }
              className="w-full rounded-md border p-2 text-sm"
            />
            {error && <p className="text-sm font-medium text-red-700">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="destructive" disabled={busy} onClick={send}>
                {busy ? t.saving : t.rejectAndSendReason}
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
                {t.cancel}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
