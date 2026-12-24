'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';

export function PlanButton({ planCode, label, variant = 'outline', disabled }: { planCode: string; label: string; variant?: 'default' | 'outline'; disabled?: boolean }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const choose = async () => {
    setLoading(true);
    setError('');
    const res = await fetch('/api/subscriptions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan_code: planCode, provider: 'chapa' }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoading(false);
      setError(json.error || 'Could not change the plan.');
      return;
    }
    // Paid plans return a Chapa checkout link. Free plans return the new subscription.
    if (json.checkout_url) {
      window.location.href = json.checkout_url;
      return;
    }
    setLoading(false);
    router.refresh();
  };

  return (
    <div>
      <Button className="w-full" variant={variant} disabled={disabled || loading} onClick={choose}>
        {loading ? 'Opening payment...' : label}
      </Button>
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  );
}
