'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function ContactForm({
  propertyId,
  agentName,
  defaultName = '',
  defaultEmail = '',
  loggedIn,
}: {
  propertyId: string;
  agentName?: string;
  defaultName?: string;
  defaultEmail?: string;
  loggedIn: boolean;
}) {
  const router = useRouter();
  const [kind, setKind] = useState<'contact' | 'tour'>('contact');
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSending(true);
    setError(null);
    const data = Object.fromEntries(new FormData(e.currentTarget).entries());

    const res = await fetch('/api/inquiries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, property_id: propertyId, kind }),
    });
    const json = await res.json();
    setSending(false);

    if (!res.ok) {
      setError(json.error || 'Could not send your message.');
      return;
    }
    setDone(true);
    router.refresh();
  };

  if (done) {
    return (
      <div className="rounded-md bg-green-50 border border-green-200 p-4 text-sm">
        <p className="font-medium text-green-900">Your message was sent.</p>
        <p className="text-green-800 mt-1">The agent will reply in the Messages page. {loggedIn ? '' : 'Create an account to follow the reply.'}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => setDone(false)}>
          Send another message
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex rounded-xl bg-gray-100 p-1">
        <button
          type="button"
          onClick={() => setKind('contact')}
          className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${kind === 'contact' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
        >
          Ask a question
        </button>
        <button
          type="button"
          onClick={() => setKind('tour')}
          className={`flex-1 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${kind === 'tour' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'}`}
        >
          Book a viewing
        </button>
      </div>

      <div>
        <Label htmlFor="name">Your name</Label>
        <Input id="name" name="name" defaultValue={defaultName} required />
      </div>
      <div>
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" defaultValue={defaultEmail} required />
      </div>
      <div>
        <Label htmlFor="phone">Phone (optional)</Label>
        <Input id="phone" name="phone" placeholder="+251..." />
      </div>
      {kind === 'tour' && (
        <div>
          <Label htmlFor="preferred_date">Preferred date</Label>
          <Input id="preferred_date" name="preferred_date" type="date" required />
        </div>
      )}
      <div>
        <Label htmlFor="message">Message</Label>
        <Textarea
          id="message"
          name="message"
          required
          defaultValue={kind === 'tour' ? 'I would like to view this property. Is this time possible?' : ''}
          placeholder={`Ask ${agentName || 'the agent'} about this property`}
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <Button type="submit" className="w-full" disabled={sending}>
        {sending ? 'Sending...' : kind === 'tour' ? 'Request viewing' : 'Send message'}
      </Button>
      <p className="text-xs text-gray-500">Your contact details go only to the listing agent.</p>
    </form>
  );
}
