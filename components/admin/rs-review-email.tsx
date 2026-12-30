'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

/** Admin sends the RS company an email to ask for more details or documents. */
export function RsReviewEmail({ id, company, email }: { id: string; company: string; email: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const template = [
    `Hello ${company},`,
    '',
    'We are reviewing your Real Estate (RS) account on Addis Balebet. Please send us more details or documents so we can finish the review:',
    '',
    '- ',
    '',
    'Thank you,',
    'Addis Balebet team',
  ].join('\n');

  const start = () => {
    setMessage(template);
    setNotice(null);
    setOpen(true);
  };

  const send = async () => {
    setBusy(true);
    const res = await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'email_rs', id, message }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setNotice({ ok: false, text: data.error || 'The email was not sent.' });
      return;
    }
    setOpen(false);
    setNotice({ ok: true, text: `The email was sent to ${email}.` });
    router.refresh();
  };

  return (
    <div className="w-full sm:w-auto">
      {!open && (
        <Button size="sm" variant="outline" onClick={start}>
          Request more info
        </Button>
      )}
      {open && (
        <div className="space-y-2 rounded-md border bg-gray-50 p-3 text-sm">
          <p className="font-medium">Email {company} to ask for more details or documents</p>
          <p className="text-xs text-gray-600">This goes to {email}. The company also sees the message in its RS dashboard.</p>
          <textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            rows={8}
            className="w-full rounded-md border p-2 text-sm"
            aria-label="Message to the RS company"
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={busy || message.trim().length < 10} onClick={send}>
              {busy ? 'Sending...' : 'Send email'}
            </Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}
      {notice && (
        <p className={`mt-2 text-xs font-medium ${notice.ok ? 'text-green-700' : 'text-red-700'}`}>{notice.text}</p>
      )}
    </div>
  );
}
