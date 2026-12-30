import Link from 'next/link';
import Image from 'next/image';
import { cookies } from 'next/headers';
import { BadgeCheck, Building2, MapPin } from 'lucide-react';
import { listAgents } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Stars } from '@/components/agent/stars';

export default async function AgentsPage() {
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').agents;
  const agents = listAgents();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">{t.findAgent}</h1>
        <p className="text-gray-600 mt-1">{t.subtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {agents.map((agent: any) => {
          const brand = agent.role === 'rs' ? agent.logo_url || agent.avatar_url : agent.avatar_url;
          return (
          <div key={agent.id} className="rounded-lg border overflow-hidden flex flex-col">
            {agent.role === 'rs' && agent.cover_url && (
              <div className="relative h-24 w-full bg-gray-100">
                <Image src={agent.cover_url} alt={`${agent.agency || agent.full_name} cover photo`} fill unoptimized={/^https?:\/\//.test(agent.cover_url)} className="object-cover" />
              </div>
            )}
            <div className="p-6 flex flex-col flex-1">
            <div className="flex items-center gap-4">
              {brand ? (
                <div
                  className={`relative h-16 w-16 shrink-0 overflow-hidden bg-gray-100 ${
                    agent.role === 'rs' ? 'rounded-xl border bg-white' : 'rounded-full'
                  }`}
                >
                  <Image src={brand} alt={agent.full_name} fill unoptimized={/^https?:\/\//.test(brand)} className={agent.role === 'rs' ? 'object-contain p-1.5' : 'object-cover'} />
                </div>
              ) : (
                <div className="h-16 w-16 rounded-full bg-gray-200 flex items-center justify-center text-xl font-semibold">
                  {agent.full_name.charAt(0)}
                </div>
              )}
              <div>
                <h2 className="font-semibold">{agent.role === 'rs' ? agent.agency || agent.full_name : agent.full_name}</h2>
                <p className="text-sm text-gray-600">{agent.role === 'rs' ? `${t.contact} ${agent.full_name}` : agent.agency}</p>
                <p className="text-xs text-green-700 flex items-center gap-1 mt-1">
                  <BadgeCheck className="h-3 w-3" /> {agent.role === 'rs' ? t.rsCompany : t.verifiedAgent}
                </p>
                <p className="mt-1 flex items-center gap-1 text-xs text-gray-600">
                  <Stars rating={agent.rating} />
                  {agent.review_count > 0
                    ? `${agent.rating} (${agent.review_count})`
                    : t.noReviewYet}
                </p>
              </div>
            </div>

            <p className="text-sm text-gray-600 mt-4 line-clamp-3">{agent.bio}</p>

            <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
              <span className="flex items-center gap-1"><Building2 className="h-4 w-4" />{agent.listings} {t.activeListings}</span>
              <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />Addis Ababa</span>
            </div>

            <div className="mt-5">
              <Link href={`/agents/${agent.id}`}>
                <Button variant="outline" className="w-full">{t.viewProfile}</Button>
              </Link>
            </div>
            </div>
          </div>
          );
        })}
      </div>

      <div className="mt-10 rounded-lg border p-6 bg-gray-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-semibold">{t.areYouAgent}</h2>
          <p className="text-sm text-gray-600">{t.createProfile}</p>
          <p className="text-sm text-gray-600">{t.rsCanPublish}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/signup"><Button>{t.joinAsAgent}</Button></Link>
          <Link href="/signup"><Button variant="outline">{t.joinAsRs}</Button></Link>
        </div>
      </div>
    </div>
  );
}
