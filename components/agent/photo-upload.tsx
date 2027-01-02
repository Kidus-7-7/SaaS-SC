'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Camera, UserRound } from 'lucide-react';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';

/** An agent uploads or changes the photo on the public agent profile. */
export function AgentPhotoUpload({ initialPhoto, name }: { initialPhoto: string; name: string }) {
  const t = useT().agentPhotoUpload;
  const td = useT().dashboard;
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState(initialPhoto);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSaved(false);
    if (file.size > 4 * 1024 * 1024) {
      setError(t.tooBigImage);
      return;
    }
    setBusy(true);
    const form = new FormData();
    form.set('file', file);
    const res = await fetch('/api/agent/photo', { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(json.error || t.couldNotUploadImage);
      return;
    }
    setPhoto(json.url);
    setSaved(true);
    router.refresh();
  };

  return (
    <div className="space-y-3">
      {!photo && (
        <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{td.agentPhotoRequired}</p>
      )}
      <div className="flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={busy}
          className="group relative block h-28 w-28 shrink-0 overflow-hidden rounded-full border bg-gray-100 flex items-center justify-center hover:border-primary disabled:opacity-60"
          title={t.uploadPhoto}
        >
          {photo ? (
            <Image
              src={photo}
              alt={t.photoAlt.replace('{name}', name)}
              fill
              unoptimized={/^https?:\/\//.test(photo)}
              className="object-cover"
            />
          ) : (
            <UserRound className="h-10 w-10 text-gray-300" />
          )}
          <span className="absolute inset-x-0 bottom-0 bg-black/55 py-1.5 text-center text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
            {busy ? t.uploading : photo ? t.changePhoto : t.uploadPhoto}
          </span>
        </button>
        <div>
          <input
            ref={input}
            id="agent-photo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              upload(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()} disabled={busy}>
            <Camera className="h-4 w-4 mr-1.5" />
            {busy ? t.uploading : photo ? t.changePhoto : t.uploadPhoto}
          </Button>
          <p className="mt-2 text-xs text-gray-500">{t.hint}</p>
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">{t.saved}</p>}
    </div>
  );
}
