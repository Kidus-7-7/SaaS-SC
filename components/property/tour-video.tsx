'use client';

import { useState } from 'react';
import { PlayCircle } from 'lucide-react';

/**
 * The video tour. The player loads only after the visitor presses the button,
 * so the page is not held up by YouTube.
 */
export function TourVideo({ url, title }: { url: string; title: string }) {
  const [playing, setPlaying] = useState(false);

  if (!playing) {
    return (
      <button
        type="button"
        onClick={() => setPlaying(true)}
        className="relative flex aspect-video w-full flex-col items-center justify-center gap-2 rounded overflow-hidden bg-gray-900 text-white hover:bg-gray-800"
      >
        <PlayCircle className="h-14 w-14" />
        <span className="font-medium">Play the video tour</span>
        <span className="text-xs text-gray-300">The video loads when you press this button.</span>
      </button>
    );
  }

  return (
    <div className="relative w-full aspect-video rounded overflow-hidden bg-black">
      <iframe
        src={url}
        title={`Virtual tour of ${title}`}
        className="absolute inset-0 w-full h-full"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    </div>
  );
}
