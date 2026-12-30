'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Search, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMarket, type Market } from '@/components/home/market-context';
import { useT } from '@/components/language-provider';

export function HeroSearch() {
  const router = useRouter();
  const t = useT().home;
  const [q, setQ] = useState('');
  const [localType, setLocalType] = useState<Market>('buy');
  // On the home page the choice is shared, so the featured cards can follow it.
  const shared = useMarket();
  const type = shared?.market ?? localType;
  const setType = (next: Market) => (shared ? shared.setMarket(next) : setLocalType(next));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    router.push(`/properties/list/${type}${params.size ? `?${params.toString()}` : ''}`);
  };

  return (
    <form
      onSubmit={submit}
      className="w-full max-w-3xl mx-auto rounded-2xl bg-white/95 p-2 shadow-glass ring-1 ring-black/5 backdrop-blur-md flex flex-col sm:flex-row items-stretch gap-2"
    >
      <div className="flex rounded-xl bg-gray-100 p-1 shrink-0">
        {['buy', 'rent'].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setType(option as Market)}
            className={`px-4 py-2 text-sm font-semibold rounded-lg capitalize transition-colors ${
              type === option ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            {option === 'buy' ? t.heroBuy : t.heroRent}
          </button>
        ))}
      </div>
      <div className="relative flex-1">
        <MapPin className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t.searchPlaceholder}
          aria-label={t.searchAria}
          className="h-12 w-full rounded-xl border-0 bg-transparent pl-10 pr-3 text-base placeholder:text-gray-400 focus:ring-0"
        />
      </div>
      <Button type="submit" size="lg" className="h-12 rounded-xl px-6 shrink-0">
        <Search className="h-5 w-5 mr-2" /> {t.searchButton}
      </Button>
    </form>
  );
}
