'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ReviewForm({ agentId, agentName }: { agentId: string; agentName: string }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [text, setText] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rating === 0) {
      setState('error');
      setMessage('Pick a rating from 1 to 5 stars.');
      return;
    }
    setState('busy');
    setMessage('');
    try {
      const response = await fetch('/api/agent-reviews', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ agent_id: agentId, rating, body: text }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setState('error');
        setMessage(data.error || 'The review could not be saved.');
        return;
      }
      setState('done');
      setMessage('Thank you. Your review is on this profile.');
      setText('');
      setRating(0);
      router.refresh();
    } catch {
      setState('error');
      setMessage('The review could not be saved. Try again.');
    }
  };

  return (
    <form onSubmit={submit} className="rounded-lg border p-5">
      <h3 className="font-semibold">Review {agentName}</h3>
      <p className="mt-1 text-xs text-gray-500">You can change your review later. One review for each person.</p>

      <div className="mt-3 flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} ${n === 1 ? 'star' : 'stars'}`}
            onClick={() => setRating(n)}
            onMouseEnter={() => setHover(n)}
            className="p-0.5"
          >
            <Star
              className={`h-7 w-7 ${n <= (hover || rating) ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
            />
          </button>
        ))}
        <span className="ml-2 text-sm text-gray-600">
          {rating > 0 ? `${rating} of 5` : 'Pick a rating'}
        </span>
      </div>

      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={800}
        rows={4}
        placeholder="What was it like to work with this agent?"
        className="mt-3 w-full rounded-md border p-2 text-sm"
      />

      {message && (
        <p className={`mt-2 text-sm ${state === 'error' ? 'text-red-600' : 'text-green-700'}`}>{message}</p>
      )}

      <Button type="submit" className="mt-3" disabled={state === 'busy'}>
        {state === 'busy' ? 'Saving...' : 'Send review'}
      </Button>
    </form>
  );
}
