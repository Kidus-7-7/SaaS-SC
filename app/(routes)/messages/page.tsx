import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';
import { getInquiry, listInquiriesForUser } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';
import { ReplyForm } from '@/components/messages/reply-form';

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').messages;
  if (!user) redirect('/login');

  const conversations = listInquiriesForUser(user.id);
  const sp = await searchParams;
  const activeId = sp.c || conversations[0]?.id;
  const active = activeId ? getInquiry(activeId) : null;
  const allowed = active && (active.buyer_id === user.id || active.agent_id === user.id || active.owner_id === user.id);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <h1 className="text-3xl font-bold mb-6">{t.title}</h1>

      {conversations.length === 0 ? (
        <div className="rounded-lg border p-10 text-center">
          <p className="font-medium">{t.noConversationYet}</p>
          <p className="text-gray-600 mt-1">{t.startHint}</p>
          <Link href="/properties/list/buy" className="inline-block mt-4 underline">{t.browseProperties}</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="rounded-lg border divide-y">
            {conversations.map((c: any) => (
              <Link
                key={c.id}
                href={`/messages?c=${c.id}`}
                className={`block p-4 hover:bg-gray-50 ${c.id === activeId ? 'bg-gray-50' : ''}`}
              >
                <p className="font-medium text-sm truncate">{c.property_title || t.property}</p>
                <p className="text-xs text-gray-600 truncate">{c.kind === 'tour' ? t.viewingRequest : t.question} · {c.name}</p>
                <p className="text-xs text-gray-500 truncate mt-1">{c.message}</p>
              </Link>
            ))}
          </div>

          <div className="lg:col-span-2 rounded-lg border p-5">
            {!active || !allowed ? (
              <p className="text-gray-600">{t.selectConversation}</p>
            ) : (
              <div className="space-y-4">
                <div>
                  <Link href={`/properties/${active.property_id}`} className="text-lg font-semibold hover:underline">
                    {active.property_title}
                  </Link>
                  <p className="text-sm text-gray-600">
                    {active.kind === 'tour' ? t.viewingRequest : t.question} from {active.name} ({active.email})
                    {active.preferred_date && ` · preferred date ${active.preferred_date}`}
                  </p>
                </div>

                {active.images?.[0] && (
                  <div className="relative h-40 rounded overflow-hidden bg-gray-100">
                    <Image src={active.images[0]} alt={active.property_title} fill unoptimized={/^https?:\/\//.test(active.images[0])} className="object-cover" />
                  </div>
                )}

                <div className="space-y-3">
                  <div className="rounded-lg bg-gray-50 p-3">
                    <p className="text-xs font-medium text-gray-500">{active.name}</p>
                    <p className="text-sm mt-1">{active.message}</p>
                  </div>
                  {active.messages.map((m: any) => (
                    <div key={m.id} className={`rounded-lg p-3 ${m.sender_id === user.id ? 'bg-blue-50 ml-6' : 'bg-gray-50 mr-6'}`}>
                      <p className="text-xs font-medium text-gray-500">{m.sender_name} · {new Date(m.created_at).toLocaleString()}</p>
                      <p className="text-sm mt-1 whitespace-pre-line">{m.body}</p>
                    </div>
                  ))}
                </div>

                <ReplyForm inquiryId={active.id} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
