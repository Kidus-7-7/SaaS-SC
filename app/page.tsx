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
      <section className="relative bg-gradient-to-r from-blue-700 to-blue-900 py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
            Find your next home in Ethiopia
          </h1>
          <p className="text-lg text-blue-100 mb-8 max-w-2xl mx-auto">
            Verified listings in Addis Ababa, virtual tours, agent profiles and market insight. One place for buyers, renters, sellers and agents.
          </p>
          <HeroSearch />
          <div className="mt-8 flex flex-wrap justify-center gap-6 text-sm text-blue-100">
            <span className="flex items-center gap-2"><Building2 className="h-4 w-4" /> {counts.properties} active listings</span>
            <span className="flex items-center gap-2"><Users className="h-4 w-4" /> {counts.agents} verified agents</span>
            <span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4" /> Every listing reviewed</span>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">Featured properties</h2>
            <p className="text-gray-600 mt-1">Hand picked homes and investments</p>
          </div>
          <Link href="/properties/list/buy" className="text-sm font-medium flex items-center gap-1 hover:underline">
            See all <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {latest.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-lg border p-6 bg-gray-50">
            <h2 className="text-xl font-bold mb-4">What you can do here</h2>
            <div className="grid sm:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold mb-1">Search with real filters</h3>
                <p className="text-sm text-gray-600">Filter by sub city, price, bedrooms and property type. Every page is fast and simple to use.</p>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Take a virtual tour</h3>
                <p className="text-sm text-gray-600">Watch a video walkthrough before you travel across the city.</p>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Message the agent</h3>
                <p className="text-sm text-gray-600">Ask a question or book a viewing. Keep every reply in one inbox.</p>
              </div>
              <div>
                <h3 className="font-semibold mb-1">Sell with confidence</h3>
                <p className="text-sm text-gray-600">Publish a listing, then our team reviews it before it goes live.</p>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/sell"><Button>List your property</Button></Link>
              <Link href="/agents"><Button variant="outline">Find an agent</Button></Link>
              <Link href="/advertise"><Button variant="outline">Advertise with us</Button></Link>
            </div>
          </div>
          <div className="space-y-6">
            <AdSlot slot="home" />
            <div className="rounded-lg border p-6">
              <h3 className="font-semibold mb-1 flex items-center gap-2"><MapPin className="h-4 w-4" /> Community</h3>
              <p className="text-sm text-gray-600 mb-4">Ask about neighbourhoods, prices and the paperwork before you commit.</p>
              <ul className="space-y-3">
                {topics.map((topic) => (
                  <li key={topic.id}>
                    <Link href={`/community/${topic.id}`} className="text-sm font-medium hover:underline line-clamp-2">
                      {topic.title}
                    </Link>
                    <p className="text-xs text-gray-500 mt-1">{topic.reply_count} replies · {topic.category}</p>
                  </li>
                ))}
              </ul>
              <Link href="/community" className="mt-4 inline-flex items-center text-sm font-medium hover:underline">
                Open the forum <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
