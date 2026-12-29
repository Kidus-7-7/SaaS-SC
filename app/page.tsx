import Link from 'next/link';
import { ArrowRight, Building2, MapPin, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HeroSearch } from '@/components/hero-search';
import { PropertyCard } from '@/components/property-card';
import { AdSlot } from '@/components/ad-slot';
import { listProperties, listTopics, stats } from '@/lib/db';

export default function HomePage() {
  const featured = listProperties({ featured: true, limit: 3 });
  const latest = featured.length >= 3 ? featured : listProperties({ limit: 3, sort: 'newest' });
  const counts = stats();
  const topics = listTopics().slice(0, 2);

  return (
    <div>
      <section className="relative overflow-hidden bg-[#0b1f1a]">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              'radial-gradient(60% 90% at 50% 0%, rgba(20,101,78,0.85) 0%, rgba(11,31,26,0) 70%), radial-gradient(40% 60% at 85% 10%, rgba(245,158,11,0.18) 0%, rgba(11,31,26,0) 70%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 sm:pt-20 sm:pb-24 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/80 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" /> Every listing reviewed by our team
          </span>
          <h1 className="mt-6 text-4xl md:text-5xl font-extrabold text-white tracking-tight">
            Find your next home in Ethiopia
          </h1>
          <p className="text-base sm:text-lg text-white/70 mt-4 mb-8 max-w-2xl mx-auto">
            Verified listings in Addis Ababa, virtual tours, agent profiles and market insight. One place for buyers, renters, sellers and agents.
          </p>
          <HeroSearch />
          <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto text-sm">
            <span className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white/80 backdrop-blur">
              <Building2 className="h-4 w-4 text-emerald-300" /> {counts.properties} active listings
            </span>
            <span className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white/80 backdrop-blur">
              <Users className="h-4 w-4 text-emerald-300" /> {counts.agents} verified agents
            </span>
            <span className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white/80 backdrop-blur">
              <ShieldCheck className="h-4 w-4 text-emerald-300" /> Every listing reviewed
            </span>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-7">
          <div>
            <p className="eyebrow">Hand picked</p>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-extrabold tracking-tight">Featured properties</h2>
            <p className="text-gray-600 mt-1.5">Hand picked homes and investments</p>
          </div>
          <Link
            href="/properties/list/buy"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-medium text-gray-800 shadow-card transition-colors hover:border-primary/30 hover:text-primary"
          >
            See all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {latest.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl border border-black/5 bg-white p-7 sm:p-8 shadow-card">
            <p className="eyebrow">Why Addis Balebet</p>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight mb-6">What you can do here</h2>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">Search with real filters</h3>
                <p className="text-sm text-gray-600">Filter by sub city, price, bedrooms and property type. Every page is fast and simple to use.</p>
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">Take a virtual tour</h3>
                <p className="text-sm text-gray-600">Watch a video walkthrough before you travel across the city.</p>
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">Message the agent</h3>
                <p className="text-sm text-gray-600">Ask a question or book a viewing. Keep every reply in one inbox.</p>
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">Sell with confidence</h3>
                <p className="text-sm text-gray-600">Publish a listing, then our team reviews it before it goes live.</p>
              </div>
            </div>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Link href="/sell"><Button className="rounded-xl">List your property</Button></Link>
              <Link href="/agents"><Button variant="outline" className="rounded-xl">Find an agent</Button></Link>
              <Link href="/advertise"><Button variant="outline" className="rounded-xl">Advertise with us</Button></Link>
            </div>
          </div>
          <div className="space-y-6">
            <AdSlot slot="home" />
            <div className="rounded-2xl border border-black/5 bg-white p-6 shadow-card">
              <h3 className="font-semibold mb-1.5 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-4 w-4" />
                </span>
                Community
              </h3>
              <p className="text-sm text-gray-600 mb-4">Ask about neighbourhoods, prices and the paperwork before you commit.</p>
              <ul className="space-y-3">
                {topics.map((topic) => (
                  <li key={topic.id} className="rounded-xl p-2 -mx-2 transition-colors hover:bg-gray-50">
                    <Link href={`/community/${topic.id}`} className="text-sm font-medium hover:text-primary line-clamp-2">
                      {topic.title}
                    </Link>
                    <p className="text-xs text-gray-500 mt-1">{topic.reply_count} replies · {topic.category}</p>
                  </li>
                ))}
              </ul>
              <Link href="/community" className="mt-3 inline-flex items-center text-sm font-medium text-primary hover:underline">
                Open the forum <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
