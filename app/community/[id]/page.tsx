import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound } from 'next/navigation';
import { getSessionUser } from '@/lib/auth';
import { getTopic } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';
import { ReplyForm } from '@/components/forum/topic-forms';

export default async function TopicPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').community;
  const user = await getSessionUser();
  const topic = getTopic(id);
  if (!topic) notFound();

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link href="/community" className="text-sm text-gray-600 hover:underline">← {t.back}</Link>

      <article className="mt-4 rounded-lg border p-6">
        <p className="text-xs uppercase tracking-wide text-gray-500">{topic.category}</p>
        <h1 className="text-2xl font-bold mt-2">{topic.title}</h1>
        <p className="text-xs text-gray-500 mt-2">
          {topic.author_name} · {new Date(topic.created_at).toLocaleString()}
        </p>
        <p className="mt-4 text-gray-800 whitespace-pre-line">{topic.body}</p>
      </article>

      <h2 className="text-lg font-semibold mt-8 mb-3">{topic.posts.length} {topic.posts.length === 1 ? t.reply : t.replies}</h2>
      <div className="space-y-3">
        {topic.posts.map((post: any) => (
          <div key={post.id} className="rounded-lg border p-4">
            <p className="text-xs text-gray-500">
              {post.author_name}
              {post.author_role !== 'user' && <span className="ml-2 rounded bg-green-50 px-2 py-0.5 text-green-800 capitalize">{post.author_role}</span>}
              {' · '}{new Date(post.created_at).toLocaleString()}
            </p>
            <p className="text-sm mt-2 whitespace-pre-line">{post.body}</p>
          </div>
        ))}
        {topic.posts.length === 0 && <p className="text-sm text-gray-600">{t.noReplyYet}</p>}
      </div>

      <div className="mt-6">
        <ReplyForm topicId={topic.id} loggedIn={Boolean(user)} />
      </div>
    </div>
  );
}
