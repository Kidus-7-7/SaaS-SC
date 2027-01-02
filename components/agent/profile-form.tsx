'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export type AgentProfileValues = {
  full_name: string;
  phone: string;
  agency: string;
  license_number: string;
  bio: string;
};

/** An agent changes the details on their public profile. */
export function AgentProfileForm({ initial }: { initial: AgentProfileValues }) {
  const t = useT().agentProfileForm;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSaved(false);
    const raw = Object.fromEntries(new FormData(e.currentTarget).entries());
    const res = await fetch('/api/agent/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(raw),
    });
    const json = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(json.error || t.couldNotSave);
      return;
    }
    setSaved(true);
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="full_name">{t.fullName}</Label>
          <Input id="full_name" name="full_name" defaultValue={initial.full_name} required maxLength={120} />
        </div>
        <div>
          <Label htmlFor="phone">{t.phone}</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={initial.phone} required />
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="agency">{t.agency}</Label>
          <Input id="agency" name="agency" defaultValue={initial.agency} required maxLength={120} />
          <p className="mt-1 text-xs text-gray-500">{t.agencyHint}</p>
        </div>
        <div>
          <Label htmlFor="license_number">{t.licenseNumber}</Label>
          <Input id="license_number" name="license_number" defaultValue={initial.license_number} required maxLength={80} />
          <p className="mt-1 text-xs text-gray-500">{t.licenseHint}</p>
        </div>
      </div>
      <div>
        <Label htmlFor="bio">{t.bio}</Label>
        <Textarea id="bio" name="bio" defaultValue={initial.bio} required minLength={20} maxLength={1000} rows={4} />
        <p className="mt-1 text-xs text-gray-500">{t.bioHint}</p>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">{t.profileSaved}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? t.saving : t.saveProfile}
      </Button>
    </form>
  );
}
