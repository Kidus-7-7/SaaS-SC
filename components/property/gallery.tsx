'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { imageAtWidth, isRemoteImage } from '@/lib/utils/images';

/**
 * The pictures of one home.
 * The big picture changes when the visitor clicks a small picture or an arrow.
 */
export function PropertyGallery({ title, images }: { title: string; images: string[] }) {
  const [index, setIndex] = useState(0);
  if (!images.length) {
    return (
      <div className="flex h-[320px] items-center justify-center rounded-lg bg-gray-100 text-gray-400 md:h-[420px]">
        No image provided
      </div>
    );
  }

  const current = images[Math.min(index, images.length - 1)];
  const step = (delta: number) => setIndex((old) => (old + delta + images.length) % images.length);

  return (
    <div className="space-y-3">
      <div className="relative h-[320px] overflow-hidden rounded-lg bg-gray-100 md:h-[440px]">
        <Image
          key={current}
          src={imageAtWidth(current, 1200, 70)}
          alt={`${title} photo ${index + 1}`}
          fill
          sizes="(max-width: 1024px) 100vw, 66vw"
          unoptimized={isRemoteImage(current)}
          className="object-cover"
          priority={index === 0}
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/90 p-2 shadow hover:bg-white"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <span className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-1 text-xs font-semibold text-white">
              {index + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" data-testid="photo-strip">
          {images.map((image, position) => (
            <button
              key={`${image}-${position}`}
              type="button"
              onClick={() => setIndex(position)}
              aria-label={`Show photo ${position + 1}`}
              aria-current={position === index}
              className={`relative h-20 w-28 shrink-0 overflow-hidden rounded bg-gray-100 ring-2 ${
                position === index ? 'ring-gray-900' : 'ring-transparent hover:ring-gray-300'
              }`}
            >
              <Image
                src={imageAtWidth(image, 240, 55)}
                alt={`${title} small photo ${position + 1}`}
                fill
                sizes="112px"
                unoptimized={isRemoteImage(image)}
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
      <p className="text-xs text-gray-500">
        {images.length} {images.length === 1 ? 'photo' : 'photos'} of this home.
      </p>
    </div>
  );
}
