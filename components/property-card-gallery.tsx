'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { imageAtWidth, isRemoteImage } from '@/lib/utils/images';

/**
 * The photos of one home in a list card.
 * The visitor can swipe the photos with a finger, use the arrows, or press a dot.
 */
export function CardGallery({ images, alt, compact = false }: { images: string[]; alt: string; compact?: boolean }) {
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const startX = useRef<number | null>(null);
  const moved = useRef(false);
  const total = images.length;

  const go = (delta: number) => setIndex((old) => (old + delta + total) % total);

  const onPointerDown = (event: React.PointerEvent) => {
    if (total < 2) return;
    startX.current = event.clientX;
    moved.current = false;
  };

  const onPointerMove = (event: React.PointerEvent) => {
    if (startX.current === null) return;
    const dx = event.clientX - startX.current;
    setDrag(dx);
    if (Math.abs(dx) > 12) moved.current = true;
  };

  const onPointerUp = (event: React.PointerEvent) => {
    if (startX.current === null) return;
    const dx = event.clientX - startX.current;
    startX.current = null;
    setDrag(0);
    if (dx <= -45) go(1);
    else if (dx >= 45) go(-1);
  };

  // A swipe must not open the listing. The click comes after the swipe, so block it here.
  const blockClickAfterSwipe = (event: React.MouseEvent) => {
    if (!moved.current) return;
    event.preventDefault();
    event.stopPropagation();
    moved.current = false;
  };

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden"
      style={{ touchAction: 'pan-y' }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onDragStart={(event) => event.preventDefault()}
      onPointerCancel={() => {
        startX.current = null;
        setDrag(0);
      }}
      onClickCapture={blockClickAfterSwipe}
    >
      <div
        className="flex h-full w-full"
        style={{
          transform: `translateX(calc(${-index * 100}% + ${drag}px))`,
          transition: drag ? 'none' : 'transform 300ms ease-out',
        }}
      >
        {images.map((image, position) => (
          <div key={`${image}-${position}`} className="relative h-full w-full shrink-0">
            <Image
              src={imageAtWidth(image, 640, 60)}
              alt={`${alt} photo ${position + 1}`}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
              unoptimized={isRemoteImage(image)}
              draggable={false}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          </div>
        ))}
      </div>

      {total > 1 && (
        <>
          {!compact && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  go(-1);
                }}
                className="absolute left-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-gray-800 opacity-0 shadow transition-opacity hover:bg-white group-hover:opacity-100 md:block"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  go(1);
                }}
                className="absolute right-2 top-1/2 z-10 hidden -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-gray-800 opacity-0 shadow transition-opacity hover:bg-white group-hover:opacity-100 md:block"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
          <div
            className={`absolute left-1/2 z-10 flex -translate-x-1/2 items-center ${
              compact ? 'bottom-1 gap-0.5' : 'bottom-3 gap-1.5'
            }`}
          >
            {images.map((image, position) => (
              <button
                key={`dot-${image}-${position}`}
                type="button"
                aria-label={`Show photo ${position + 1}`}
                aria-current={position === index}
                onClick={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  setIndex(position);
                }}
                className={compact ? '!min-h-0 !min-w-0 p-1 -m-0.5' : '!min-h-0 !min-w-0 p-2 -m-1'}
              >
                <span
                  className={`block rounded-full shadow-sm transition-all ${
                    compact ? 'h-1' : 'h-1.5'
                  } ${
                    position === index
                      ? compact ? 'w-2.5 bg-white' : 'w-4 bg-white'
                      : compact ? 'w-1 bg-white/70' : 'w-1.5 bg-white/70'
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
