import Link from 'next/link';
import { ArrowRight, Building2, MapPin, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { HeroSearch } from '@/components/hero-search';
import { AdSlot } from '@/components/ad-slot';
import { MarketProvider } from '@/components/home/market-context';
import { FeaturedProperties } from '@/components/home/featured-properties';
import { cookies } from 'next/headers';
import { listProperties, listTopics, stats } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';

export default async function HomePage() {
  // One set of cards for each Buy / Rent button.
  const pick = (listingType: 'sale' | 'rent') => {
    const featured = listProperties({ featured: true, listingType, limit: 3 });
    return featured.length >= 3 ? featured : listProperties({ listingType, limit: 3, sort: 'newest' });
  };
  const buyCards = pick('sale');
  const rentCards = pick('rent');
  const counts = stats();
  const topics = listTopics().slice(0, 2);
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').home;

  return (
    <div>
      <MarketProvider>
      <section className="relative overflow-hidden bg-[#0b1f1a]">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              'radial-gradient(60% 90% at 50% 0%, rgba(20,101,78,0.85) 0%, rgba(11,31,26,0) 70%), radial-gradient(40% 60% at 85% 10%, rgba(245,158,11,0.18) 0%, rgba(11,31,26,0) 70%)',
          }}
        />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-8 sm:pt-14 sm:pb-10 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-medium text-white/80 backdrop-blur">
            <ShieldCheck className="h-3.5 w-3.5" /> {t.heroBadge}
          </span>
          <h1 className="mt-6 text-4xl md:text-5xl font-extrabold text-white tracking-tight">
            {t.heroTitle}
          </h1>
          <p className="text-base sm:text-lg text-white/70 mt-4 mb-6 max-w-2xl mx-auto">
            {t.heroSubtitle}
          </p>
          <HeroSearch />
          <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl mx-auto text-sm">
            <span className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white/80 backdrop-blur">
              <Building2 className="h-4 w-4 text-emerald-300" /> {counts.properties} {t.activeListings}
            </span>
            <span className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white/80 backdrop-blur">
              <Users className="h-4 w-4 text-emerald-300" /> {counts.agents} {t.verifiedAgents}
            </span>
            <span className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-white/80 backdrop-blur">
              <ShieldCheck className="h-4 w-4 text-emerald-300" /> {t.everyListingReviewed}
            </span>
          </div>
        </div>
      </section>

      <FeaturedProperties buy={buyCards} rent={rentCards} />
      </MarketProvider>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl border border-black/5 bg-white p-7 sm:p-8 shadow-card">
            <p className="eyebrow">{t.whyEyebrow}</p>
            <h2 className="mt-1.5 text-xl sm:text-2xl font-extrabold tracking-tight mb-6">{t.whyTitle}</h2>
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-6">
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">{t.searchFiltersTitle}</h3>
                <p className="text-sm text-gray-600">{t.searchFiltersBody}</p>
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">{t.virtualTourTitle}</h3>
                <p className="text-sm text-gray-600">{t.virtualTourBody}</p>
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">{t.messageAgentTitle}</h3>
                <p className="text-sm text-gray-600">{t.messageAgentBody}</p>
              </div>
              <div>
                <h3 className="text-base font-semibold tracking-normal mb-1">{t.sellTitle}</h3>
                <p className="text-sm text-gray-600">{t.sellBody}</p>
              </div>
            </div>
            <div className="mt-7 flex flex-wrap gap-2.5">
              <Link href="/sell"><Button className="rounded-xl">{t.listProperty}</Button></Link>
              <Link href="/agents"><Button variant="outline" className="rounded-xl">{t.findAgent}</Button></Link>
              <Link href="/advertise"><Button variant="outline" className="rounded-xl">{t.advertiseWithUs}</Button></Link>
            </div>
          </div>
          <div className="space-y-6">
            <AdSlot slot="home" />
            <AdSlot slot="home2" />
            <div className="rounded-2xl border border-black/5 bg-white p-6 shadow-card">
              <h3 className="font-semibold mb-1.5 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-4 w-4" />
                </span>
                {t.communityTitle}
              </h3>
              <p className="text-sm text-gray-600 mb-4">{t.communityBody}</p>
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
                {t.openForum} <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
