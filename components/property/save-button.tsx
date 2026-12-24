'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function SaveButton({ propertyId, initial = false, loggedIn }: { propertyId: string; initial?: boolean; loggedIn: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [message, setMessage] = useState('');

  const toggle = async () => {
    if (!loggedIn) {
      setMessage('Log in to save a property.');
      return;
    }
    const res = await fetch(`/api/properties/${propertyId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'save' }),
    });
    const json = await res.json();
    if (res.ok) setSaved(json.saved);
    else setMessage(json.error || 'Could not save.');
  };

  return (
    <div>
      <Button variant="outline" className="w-full" onClick={toggle}>
        <Heart className={`h-4 w-4 mr-2 ${saved ? 'fill-red-500 text-red-500' : ''}`} />
        {saved ? 'Saved' : 'Save this property'}
      </Button>
      {message && <p className="text-xs text-gray-600 mt-2">{message}</p>}
    </div>
  );
}
