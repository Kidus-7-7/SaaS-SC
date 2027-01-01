import Image from 'next/image';
import Link from 'next/link';
import { pickAdForSlot } from '@/lib/db';
import { isRemoteImage } from '@/lib/utils/images';
import { cached } from '@/lib/ops/cache';

// One ad per day per slot. The ad changes at 00:00 UTC (03:00 Addis time),
// so every active ad with paid days left gets a turn in a fair queue.
// All visitors see the same ad on the same day.

export function AdSlot({ slot, className = '' }: { slot: 'home' | 'home2' | 'sidebar' | 'list' | 'list2'; className?: string }) {
  // Short app cache so a busy page does not pick the same slot many times per second.
  const day = new Date().toISOString().slice(0, 10);
  const ad = cached('app', `ad:${slot}:${day}`, 15000, () => pickAdForSlot(slot));
  if (!ad) return null;

  return (
    <div className={`rounded-lg border overflow-hidden bg-white ${className}`}>
      <div className="flex items-center justify-between px-3 py-1.5 bg-gray-50 border-b">
        <span className="text-[11px] uppercase tracking-wide text-gray-500">Sponsored</span>
        <span className="text-[11px] text-gray-400">{ad.advertiser}</span>
      </div>
      <Link href={ad.link_url || '/advertise'} className="flex gap-3 p-3 hover:bg-gray-50">
        {ad.image_url && (
          <div className="relative h-16 w-16 rounded overflow-hidden shrink-0 bg-gray-100">
            <Image src={ad.image_url} alt={ad.title} fill unoptimized={isRemoteImage(ad.image_url)} className="object-cover" />
          </div>
        )}
        <div className="min-w-0">
          <p className="font-medium text-sm truncate">{ad.title}</p>
          <p className="text-xs text-gray-600 line-clamp-2">{ad.body}</p>
        </div>
      </Link>
    </div>
  );
}
