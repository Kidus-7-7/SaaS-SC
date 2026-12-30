import Link from 'next/link';
import { MessageSquare, Pin } from 'lucide-react';
import { cookies } from 'next/headers';
import { listTopics } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { getDictionary, isLang } from '@/lib/i18n';
import { NewTopicForm } from '@/components/forum/topic-forms';

export default async function CommunityPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').community;
  const CATEGORIES = [
    ['all', t.allTopics],
    ['buying', t.buyingAndSelling],
    ['neighbourhoods', t.neighbourhoods],
    ['renting', t.renting],
    ['finance', t.financeAndPaperwork],
    ['general', t.general],
  ];
  const sp = await searchParams;
  const category = sp.category || 'all';
  const topics = listTopics(category);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{t.title}</h1>
          <p className="text-gray-600 mt-1">{t.subtitle}</p>
        </div>
        <NewTopicForm loggedIn={Boolean(user)} />
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {CATEGORIES.map(([value, label]) => (
          <Link
            key={value}
            href={value === 'all' ? '/community' : `/community?category=${value}`}
            className={`rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors ${category === value ? 'border-primary bg-primary text-primary-foreground' : 'border-black/10 bg-white text-gray-700 hover:border-primary/30 hover:text-primary'}`}
          >
            {label}
          </Link>
        ))}
      </div>

      <div className="mt-6 divide-y overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card">
        {topics.length === 0 && <p className="p-8 text-center text-gray-600">{t.noTopicInCategory}</p>}
        {topics.map((topic: any) => (
          <Link key={topic.id} href={`/community/${topic.id}`} className="block p-5 hover:bg-gray-50">
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-semibold flex items-center gap-2">
                  {topic.pinned === 1 && <Pin className="h-4 w-4 text-amber-600" />}
                  {topic.title}
                </p>
                <p className="text-sm text-gray-600 line-clamp-2 mt-1">{topic.body}</p>
                <p className="text-xs text-gray-500 mt-2">
                  {topic.author_name} · {new Date(topic.created_at).toLocaleDateString()} · {topic.category}
                </p>
              </div>
              <span className="flex items-center gap-1 text-sm text-gray-500 shrink-0">
                <MessageSquare className="h-4 w-4" /> {topic.reply_count}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
