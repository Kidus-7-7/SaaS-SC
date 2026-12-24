'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { BellPlus, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function SaveSearchButton({ filters, loggedIn }: { filters: Record<string, string>; loggedIn: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const save = async () => {
    if (!loggedIn) {
      router.push('/login');
      return;
    }
    setState('busy');
    try {
      const response = await fetch('/api/saved-searches', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ filters }),
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok) {
        setState('done');
        setMessage('Saved. We email you when a new home matches this search.');
      } else {
        setState('error');
        setMessage(data.error || 'The search could not be saved.');
      }
    } catch {
      setState('error');
      setMessage('The search could not be saved. Try again.');
    }
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" size="sm" onClick={save} disabled={state === 'busy' || state === 'done'}>
        {state === 'done' ? <Check className="mr-2 h-4 w-4" /> : <BellPlus className="mr-2 h-4 w-4" />}
        {state === 'busy' ? 'Saving...' : state === 'done' ? 'Search saved' : 'Save this search'}
      </Button>
      {message && (
        <p className={`text-xs ${state === 'error' ? 'text-red-700' : 'text-green-700'}`}>{message}</p>
      )}
    </div>
  );
}
