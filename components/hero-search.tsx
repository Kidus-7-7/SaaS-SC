'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function HeroSearch() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [type, setType] = useState('buy');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    router.push(`/properties/list/${type}${params.size ? `?${params.toString()}` : ''}`);
  };

  return (
    <form onSubmit={submit} className="w-full max-w-2xl mx-auto bg-white rounded-lg p-2 flex flex-col sm:flex-row gap-2 shadow-lg">
      <div className="flex rounded-md border p-1">
        {['buy', 'rent'].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setType(option)}
            className={`px-3 py-1 text-sm rounded capitalize ${type === option ? 'bg-black text-white' : 'text-gray-600'}`}
          >
            {option}
          </button>
        ))}
      </div>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Bole, CMC, apartment, villa..."
        className="flex-1 h-11 px-3 rounded-md border-0 focus:ring-0 text-base"
      />
      <Button type="submit" size="lg" className="h-11">
        <Search className="h-5 w-5 mr-2" /> Search
      </Button>
    </form>
  );
}
