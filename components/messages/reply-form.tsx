'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

export function ReplyForm({ inquiryId }: { inquiryId: string }) {
  const router = useRouter();
  const t = useT().messages;
  const [body, setBody] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    setSending(true);
    setError('');
    const res = await fetch('/api/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiry_id: inquiryId, body }),
    });
    const json = await res.json();
    setSending(false);
    if (!res.ok) {
      setError(json.error || t.couldNotSend);
      return;
    }
    setBody('');
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-2">
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder={t.writeReply} rows={3} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" disabled={sending || !body.trim()}>{sending ? t.sending : t.sendReply}</Button>
    </form>
  );
}
