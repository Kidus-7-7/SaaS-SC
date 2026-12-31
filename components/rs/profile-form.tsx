'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export type RsProfileValues = {
  agency: string;
  bio: string;
  license_number: string;
  certificate_no: string;
  certificate_issuer: string;
  website: string;
  phone: string;
  total_sites: number;
  completed_sales: number;
  developing_sites: number;
};

export function RsProfileForm({ initial }: { initial: RsProfileValues }) {
  const t = useT().rsProfileForm;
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
    const res = await fetch('/api/rs/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...raw,
        total_sites: Number(raw.total_sites),
        completed_sales: Number(raw.completed_sales),
        developing_sites: Number(raw.developing_sites),
      }),
    });
    const json = await res.json();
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
          <Label htmlFor="agency">{t.companyName}</Label>
          <Input id="agency" name="agency" defaultValue={initial.agency} required />
        </div>
        <div>
          <Label htmlFor="phone">{t.contactPhone}</Label>
          <Input id="phone" name="phone" type="tel" defaultValue={initial.phone} required />
        </div>
      </div>
      <div>
        <Label htmlFor="website">{t.websiteOptional}</Label>
        <Input id="website" name="website" type="text" inputMode="url" placeholder={t.websitePlaceholder} defaultValue={initial.website} />
      </div>
      <div>
        <Label htmlFor="bio">{t.companyBackground}</Label>
        <Textarea id="bio" name="bio" defaultValue={initial.bio} required minLength={20} rows={4} />
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <Label htmlFor="license_number">{t.licenseNumber}</Label>
          <Input id="license_number" name="license_number" defaultValue={initial.license_number} required />
        </div>
        <div>
          <Label htmlFor="certificate_no">{t.certificateNumber}</Label>
          <Input id="certificate_no" name="certificate_no" defaultValue={initial.certificate_no} required />
        </div>
        <div>
          <Label htmlFor="certificate_issuer">{t.certificateIssuer}</Label>
          <Input id="certificate_issuer" name="certificate_issuer" defaultValue={initial.certificate_issuer} required />
        </div>
      </div>
      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <Label htmlFor="total_sites">{t.totalSites}</Label>
          <Input id="total_sites" name="total_sites" type="number" min={0} step={1} defaultValue={initial.total_sites} required />
        </div>
        <div>
          <Label htmlFor="completed_sales">{t.completedSales}</Label>
          <Input id="completed_sales" name="completed_sales" type="number" min={0} step={1} defaultValue={initial.completed_sales} required />
        </div>
        <div>
          <Label htmlFor="developing_sites">{t.developingSites}</Label>
          <Input id="developing_sites" name="developing_sites" type="number" min={0} step={1} defaultValue={initial.developing_sites} required />
        </div>
      </div>
      <p className="text-xs text-gray-500">
        {t.activeSitesNote}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">{t.profileSaved}</p>}
      <Button type="submit" disabled={loading}>
        {loading ? t.saving : t.saveProfile}
      </Button>
    </form>
  );
}
