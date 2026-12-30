'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Building2, ImagePlus, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Kind = 'logo' | 'cover';

/** A Real Estate (RS) account uploads its logo and cover photo for its public profile. */
export function RsBrandUpload({ initialLogo, initialCover, companyName }: { initialLogo: string; initialCover: string; companyName: string }) {
  const router = useRouter();
  const logoInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);
  const [logo, setLogo] = useState(initialLogo);
  const [cover, setCover] = useState(initialCover);
  const [busy, setBusy] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Kind | null>(null);

  const upload = async (kind: Kind, file: File | undefined) => {
    if (!file) return;
    setError(null);
    setSaved(null);
    if (file.size > 4 * 1024 * 1024) {
      setError('The image is too big. Keep it under 4 MB.');
      return;
    }
    setBusy(kind);
    const form = new FormData();
    form.set('kind', kind);
    form.set('file', file);
    const res = await fetch('/api/rs/media', { method: 'POST', body: form });
    const json = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) {
      setError(json.error || 'Could not upload the image.');
      return;
    }
    if (kind === 'logo') setLogo(json.url);
    else setCover(json.url);
    setSaved(kind);
    router.refresh();
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
        <div className="min-w-0">
          <p className="text-sm font-medium mb-2">Company logo</p>
          <button
            type="button"
            onClick={() => logoInput.current?.click()}
            disabled={busy !== null}
            className="group relative block h-36 w-36 overflow-hidden rounded-xl border bg-white flex items-center justify-center hover:border-primary disabled:opacity-60"
            title="Upload logo"
          >
            {logo ? (
              <Image src={logo} alt={`${companyName || 'Company'} logo`} fill unoptimized={/^https?:\/\//.test(logo)} className="object-contain p-2" />
            ) : (
              <Building2 className="h-10 w-10 text-gray-300" />
            )}
            <span className="absolute inset-x-0 bottom-0 bg-black/55 py-1.5 text-center text-[11px] font-medium text-white opacity-0 transition group-hover:opacity-100">
              {busy === 'logo' ? 'Uploading…' : logo ? 'Change logo' : 'Upload logo'}
            </span>
          </button>
          <input
            ref={logoInput}
            id="logo"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              upload('logo', event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <p className="mt-2 text-xs text-gray-500">Square picture. JPG, PNG or WebP, up to 4 MB.</p>
        </div>

        <div className="min-w-0">
          <p className="text-sm font-medium mb-2">Cover photo</p>
          <div className="relative aspect-[3/1] w-full overflow-hidden rounded-xl border bg-gray-100">
            {cover ? (
              <Image src={cover} alt={`${companyName || 'Company'} cover photo`} fill unoptimized={/^https?:\/\//.test(cover)} className="object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-gray-400">
                <ImagePlus className="h-7 w-7" />
                <span className="text-xs">No cover photo yet</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => coverInput.current?.click()}
              disabled={busy !== null}
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-3 py-1.5 text-xs font-medium text-gray-900 shadow hover:bg-white disabled:opacity-60"
            >
              <Upload className="h-3.5 w-3.5" />
              {busy === 'cover' ? 'Uploading…' : cover ? 'Change cover' : 'Upload cover'}
            </button>
          </div>
          <input
            ref={coverInput}
            id="cover"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              upload('cover', event.target.files?.[0]);
              event.target.value = '';
            }}
          />
          <p className="mt-2 text-xs text-gray-500">Wide picture at the top of your public profile. JPG, PNG or WebP, up to 4 MB.</p>
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">{saved === 'logo' ? 'Logo saved.' : 'Cover photo saved.'}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" onClick={() => logoInput.current?.click()} disabled={busy !== null}>
          {logo ? 'Change logo' : 'Upload logo'}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => coverInput.current?.click()} disabled={busy !== null}>
          {cover ? 'Change cover photo' : 'Upload cover photo'}
        </Button>
      </div>
    </div>
  );
}
