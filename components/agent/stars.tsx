import { Star } from 'lucide-react';

/** Five stars, with the score rounded to the nearest whole star. */
export function Stars({ rating }: { rating: number | null }) {
  const filled = Math.round(Number(rating ?? 0));
  return (
    <span
      className="inline-flex items-center gap-0.5 align-middle"
      aria-label={rating ? `${rating} out of 5 stars` : 'No rating yet'}
      title={rating ? `${rating} out of 5 stars` : 'No rating yet'}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-4 w-4 ${n <= filled ? 'fill-amber-400 text-amber-400' : 'text-gray-300'}`}
        />
      ))}
    </span>
  );
}
