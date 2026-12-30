'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function AdminActions({
  id,
  action,
  label,
  variant = 'outline',
  confirmText,
}: {
  id: string;
  action: 'approve_listing' | 'reject_listing' | 'delete_listing' | 'approve_ad' | 'reject_ad' | 'approve_rs' | 'reject_rs' | 'delete_rs';
  label: string;
  variant?: 'default' | 'outline' | 'destructive';
  confirmText?: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true);
    await fetch('/api/admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, id }),
    });
    setBusy(false);
    router.refresh();
  };

  return (
    <Button size="sm" variant={variant} disabled={busy} onClick={run}>
      {busy ? '...' : label}
    </Button>
  );
}
