'use client';

import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { useT } from '@/components/language-provider';

/** One room of the walkthrough, before it is sent to the server. */
export type TourRoomDraft = { name: string; file: File; preview: string; odd: boolean };

const ROOM_NAMES = [
  'Living room', 'Kitchen', 'Bedroom', 'Bathroom', 'Balcony', 'Dining room',
  'Hall', 'Office', 'Shop floor', 'Garden', 'Outside the house',
];

const MAX_ROOMS = 8;
const WIDTH = 3072;
const HEIGHT = 1536;

/**
 * Turn the photo from the phone into a 2:1 picture. The viewer wraps it around
 * a ball, so the middle of the picture is the view in front of the camera.
 * A phone 360 photo is already 2:1 and passes through almost unchanged.
 */
async function toSpherePhoto(file: File): Promise<{ file: File; preview: string; odd: boolean }> {
  const url = URL.createObjectURL(file);
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not read that photo.'));
    el.src = url;
  });
  const ratio = image.naturalWidth / Math.max(1, image.naturalHeight);
  const odd = ratio < 1.6 || ratio > 3.2;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { file, preview: url, odd };
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  // Fill the frame and keep the centre of the photo.
  const scale = Math.max(WIDTH / image.naturalWidth, HEIGHT / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
  if (!blob) return { file, preview: url, odd };
  const name = file.name.replace(/\.[^.]+$/, '') || 'room';
  return { file: new File([blob], `${name}-360.jpg`, { type: 'image/jpeg' }), preview: URL.createObjectURL(blob), odd };
}

/**
 * The phone capture for the 3D walkthrough. The seller picks a room, opens the
 * phone camera in 360 mode and takes one photo. Each photo becomes a room the
 * buyer can look around in.
 */
export function TourCapture({
  value,
  onChange,
}: {
  value: TourRoomDraft[];
  onChange: (rooms: TourRoomDraft[]) => void;
}) {
  const t = useT().sell;
  const [roomName, setRoomName] = useState(ROOM_NAMES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const addPhoto = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;
    setBusy(true);
    setError(null);
    const room = await toSpherePhoto(files[0]);
    setBusy(false);
    if (value.length >= MAX_ROOMS) {
      setError(t.tourMaxRooms.replace('{max}', String(MAX_ROOMS)));
      return;
    }
    onChange([...value, { name: roomName, file: room.file, preview: room.preview, odd: room.odd }]);
  };

  const remove = (index: number) => onChange(value.filter((_, i) => i !== index));

  return (
    <div className="space-y-3">
      <div className="rounded-md border bg-gray-50 p-3">
        <p className="text-sm font-medium">{t.tourTitle}</p>
        <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-xs text-gray-600">
          <li>{t.tourStep1}</li>
          <li>{t.tourStep2}</li>
          <li>{t.tourStep3}</li>
          <li>{t.tourStep4}</li>
          <li>{t.tourStep5}</li>
        </ol>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-gray-700">
            {t.tourRoom}
            <select
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              className="mt-1 block rounded-md border bg-white p-2 text-sm"
            >
              {ROOM_NAMES.map((name) => <option key={name} value={name}>{(t.roomLabels as Record<string, string>)[name] || name}</option>)}
            </select>
          </label>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy || value.length >= MAX_ROOMS}
            className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:bg-gray-300"
          >
            <Camera className="h-4 w-4" />
            {busy ? t.tourPreparing : t.tourAdd}
          </button>
          <span className="text-xs text-gray-500">{t.tourRoomsCount.replace('{count}', String(value.length)).replace('{max}', String(MAX_ROOMS))}</span>
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={addPhoto}
          className="hidden"
        />
        {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
      </div>

      {value.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {value.map((room, index) => (
            <li key={room.preview} className="relative overflow-hidden rounded-md border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={room.preview} alt={room.name} className="h-20 w-full object-cover" />
              <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                <span className="truncate text-xs">{(t.roomLabels as Record<string, string>)[room.name] || room.name}</span>
                <button
                  type="button"
                  aria-label={t.tourRemove.replace('{name}', (t.roomLabels as Record<string, string>)[room.name] || room.name)}
                  onClick={() => remove(index)}
                  className="!min-h-0 !min-w-0 rounded-full p-0.5 text-gray-500 hover:bg-gray-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {room.odd && (
                <p className="bg-amber-50 px-1.5 pb-1 text-[10px] leading-tight text-amber-700">
                  {t.tourNot360}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
