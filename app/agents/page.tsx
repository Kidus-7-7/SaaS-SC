import Link from 'next/link';
import Image from 'next/image';
import { cookies } from 'next/headers';
import { BadgeCheck, Building2, Mail, MapPin, Phone } from 'lucide-react';
import { listAgentsPaged } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Stars } from '@/components/agent/stars';

export default async function AgentsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; page?: string }>;
}) {
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').agents;
  const sp = await searchParams;
  const type = sp.type === 'rs' ? 'rs' : 'agent';
  const pageNumber = Number(sp.page || 1);
  const { items: agents, total, page, pages, counts } = listAgentsPaged(
    type,
    Number.isFinite(pageNumber) ? pageNumber : 1,
  );

  const tabClass = (active: boolean) =>
    `rounded-full px-4 py-2 text-sm font-medium transition-colors ${
      active ? 'bg-primary text-primary-foreground' : 'border text-gray-700 hover:bg-gray-100'
    }`;
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (type === 'rs') params.set('type', 'rs');
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return qs ? `/agents?${qs}` : '/agents';
  };

  const pageNumbers: number[] = [];
  for (let p = 1; p <= pages; p += 1) pageNumbers.push(p);
  const visiblePages = pageNumbers.filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 2);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">{t.findAgent}</h1>
        <p className="text-gray-600 mt-1">{t.subtitle}</p>
      </div>

      <div className="mb-6 flex flex-wrap items-center gap-2">
        <Link href="/agents" className={tabClass(type === 'agent')}>
          {t.tabAgents} ({counts.agent})
        </Link>
        <Link href="/agents?type=rs" className={tabClass(type === 'rs')}>
          {t.tabRs} ({counts.rs})
        </Link>
      </div>

      {agents.length === 0 ? (
        <p className="text-gray-600 text-sm">{type === 'rs' ? t.noRs : t.noAgents}</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {agents.map((agent: any) => {
            const isRs = type === 'rs';
            const brand = isRs ? agent.logo_url || agent.avatar_url : agent.avatar_url;
            return (
            <div key={agent.id} className="rounded-lg border overflow-hidden flex flex-col">
              {isRs && agent.cover_url && (
                <div className="relative h-24 w-full bg-gray-100">
                  <Image src={agent.cover_url} alt={`${agent.agency || agent.full_name} cover photo`} fill unoptimized={/^https?:\/\//.test(agent.cover_url)} className="object-cover" />
                </div>
              )}
              <div className="p-6 flex flex-col flex-1">
              <div className="flex items-center gap-4">
                {brand ? (
                  <div
                    className={`relative h-16 w-16 shrink-0 overflow-hidden bg-gray-100 ${
                      isRs ? 'rounded-xl border bg-white' : 'rounded-full'
                    }`}
                  >
                    <Image src={brand} alt={agent.full_name} fill unoptimized={/^https?:\/\//.test(brand)} className={isRs ? 'object-contain p-1.5' : 'object-cover'} />
                  </div>
                ) : (
                  <div className="h-16 w-16 rounded-full bg-gray-200 flex items-center justify-center text-xl font-semibold">
                    {agent.full_name.charAt(0)}
                  </div>
                )}
                <div>
                  <h2 className="font-semibold">{isRs ? agent.agency || agent.full_name : agent.full_name}</h2>
                  {isRs ? (
                    <p className="text-sm text-gray-600">{`${t.contact} ${agent.full_name}`}</p>
                  ) : agent.agency ? (
                    <p className="text-sm text-gray-600">{agent.agency}</p>
                  ) : null}
                  <p className="text-xs text-green-700 flex items-center gap-1 mt-1">
                    <BadgeCheck className="h-3 w-3" /> {isRs ? t.rsCompany : t.verifiedAgent}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-gray-600">
                    <Stars rating={agent.rating} />
                    {agent.review_count > 0
                      ? `${agent.rating} (${agent.review_count})`
                      : t.noReviewYet}
                  </p>
                </div>
              </div>

              {agent.bio && <p className="text-sm text-gray-600 mt-4 line-clamp-3">{agent.bio}</p>}

              <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
                <span className="flex items-center gap-1"><Building2 className="h-4 w-4" />{agent.listings} {t.activeListings}</span>
                <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />Addis Ababa</span>
              </div>

              {(agent.phone || agent.email) && (
                <div className="mt-3 space-y-1 text-sm text-gray-700">
                  {agent.phone && (
                    <a href={`tel:${agent.phone}`} className="flex items-center gap-1.5 hover:underline">
                      <Phone className="h-4 w-4 shrink-0 text-gray-500" />
                      <span className="break-all">{agent.phone}</span>
                    </a>
                  )}
                  {agent.email && (
                    <a href={`mailto:${agent.email}`} className="flex items-center gap-1.5 hover:underline">
                      <Mail className="h-4 w-4 shrink-0 text-gray-500" />
                      <span className="break-all">{agent.email}</span>
                    </a>
                  )}
                </div>
              )}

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
      )}

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} className="rounded-full border px-4 py-2 text-sm font-medium hover:bg-gray-100">
              {t.previous}
            </Link>
          ) : (
            <span className="rounded-full border px-4 py-2 text-sm text-gray-400">{t.previous}</span>
          )}
          {visiblePages.map((p, i) => {
            const prev = visiblePages[i - 1];
            const gap = prev !== undefined && p - prev > 1;
            return (
              <span key={p} className="flex items-center gap-2">
                {gap && <span className="text-gray-400">…</span>}
                <Link
                  href={pageHref(p)}
                  aria-current={p === page ? 'page' : undefined}
                  className={`rounded-full px-4 py-2 text-sm font-medium ${
                    p === page ? 'bg-primary text-primary-foreground' : 'border hover:bg-gray-100'
                  }`}
                >
                  {p}
                </Link>
              </span>
            );
          })}
          {page < pages ? (
            <Link href={pageHref(page + 1)} className="rounded-full border px-4 py-2 text-sm font-medium hover:bg-gray-100">
              {t.next}
            </Link>
          ) : (
            <span className="rounded-full border px-4 py-2 text-sm text-gray-400">{t.next}</span>
          )}
          <span className="w-full text-center text-xs text-gray-500 sm:w-auto sm:ml-2">
            {t.pageOf.replace('{page}', String(page)).replace('{pages}', String(pages))} · {total}
          </span>
        </nav>
      )}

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
