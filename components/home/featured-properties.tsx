'use client';

import Link from 'next/link';
import { ArrowRight, Home } from 'lucide-react';
import { PropertyCard } from '@/components/property-card';
import { useMarket } from '@/components/home/market-context';

/** Featured cards that follow the Buy / Rent buttons in the hero search. */
export function FeaturedProperties({ buy, rent }: { buy: any[]; rent: any[] }) {
  const market = useMarket()?.market ?? 'buy';
  const items = (market === 'rent' ? rent : buy).slice(0, 3);
  const label = market === 'rent' ? 'for rent' : 'for sale';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
        <div>
          <p className="eyebrow">Hand picked</p>
          <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight">
            Featured properties {label}
          </h2>
          <p className="text-gray-600 mt-1.5">Hand picked homes and investments</p>
        </div>
        <Link
          href={`/properties/list/${market}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium text-gray-800 shadow-card transition-colors hover:border-primary/30 hover:text-primary"
        >
          See all <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {items.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-black/5 bg-white p-10 text-center shadow-card">
          <Home className="mx-auto h-6 w-6 text-gray-300" />
          <p className="mt-3 text-sm text-gray-600">
            No homes {label} yet. New listings appear here after our team reviews them.
          </p>
          <Link
            href={`/properties/list/${market}`}
            className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            Browse all listings <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      )}
    </section>
  );
}
