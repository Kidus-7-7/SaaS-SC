'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

/**
 * Delete an RS account. An approved account needs a reason and a second
 * confirmation before the delete goes through.
 */
export function RsDeleteAccount({ id, company, approved }: { id: string; company: string; approved: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const start = () => {
    setReason('');
    setError('');
    setStep(approved ? 1 : 2);
    setOpen(true);
  };

  const next = () => {
    if (reason.trim().length < 5) {
      setError('Enter a reason for the deletion (at least 5 characters).');
      return;
    }
    setError('');
    setStep(2);
  };

  const remove = async () => {
    setBusy(true);
    setError('');
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'delete_rs', id, reason: reason.trim(), confirm: true }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error || 'Could not delete this account.');
      return;
    }
    setOpen(false);
    router.refresh();
  };

  return (
    <>
      <Button size="sm" variant="outline" onClick={start}>
        Delete
      </Button>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Delete ${company}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
        >
          <div className="w-full max-w-md space-y-4 rounded-lg bg-white p-5 text-left shadow-xl">
            <h3 className="text-lg font-bold">Delete {company}?</h3>

            {approved && step === 1 && (
              <>
                <p className="text-sm text-gray-700">
                  This company is approved and may have live listings and ads. Enter the reason for the deletion. The
                  reason is saved in the System log.
                </p>
                <label className="block text-sm font-medium" htmlFor={`rs-delete-reason-${id}`}>
                  Reason for deletion
                </label>
                <textarea
                  id={`rs-delete-reason-${id}`}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  rows={3}
                  placeholder="For example: the company asked to close its account."
                  className="w-full rounded-md border p-2 text-sm"
                />
                {error && <p className="text-sm font-medium text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={next}>
                    Continue
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </>
            )}

            {((approved && step === 2) || !approved) && (
              <>
                <p className="text-sm text-gray-700">
                  <strong>Second confirmation.</strong> This permanently deletes {company}, its listings, ads and notices.
                  This cannot be undone.
                </p>
                {approved && (
                  <p className="rounded-md bg-amber-50 p-2 text-sm text-amber-800">
                    Reason: {reason.trim()}
                  </p>
                )}
                {error && <p className="text-sm font-medium text-red-700">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="destructive" disabled={busy} onClick={remove}>
                    {busy ? 'Deleting...' : 'Yes, delete permanently'}
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => (approved ? setStep(1) : setOpen(false))}>
                    {approved ? 'Back' : 'Cancel'}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
