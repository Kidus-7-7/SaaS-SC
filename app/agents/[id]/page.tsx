import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BadgeCheck, Globe, Mail, Phone } from 'lucide-react';
import { getAgent } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { PropertyCard } from '@/components/property-card';
import { Stars } from '@/components/agent/stars';
import { ReviewForm } from '@/components/agent/review-form';
import { RsMetricsBox } from '@/components/rs/metrics-box';

export default async function AgentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const agent = getAgent(id);
  if (!agent) notFound();
  const user = await getSessionUser();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="rounded-lg border overflow-hidden">
        {agent.role === 'rs' && agent.cover_url && (
          <div className="relative h-40 sm:h-56 w-full bg-gray-100">
            <Image
              src={agent.cover_url}
              alt={`${agent.agency || agent.full_name} cover photo`}
              fill
              unoptimized={/^https?:\/\//.test(agent.cover_url)}
              className="object-cover"
            />
          </div>
        )}
        <div className="p-6 flex flex-col sm:flex-row gap-6">
        {agent.avatar_url || (agent.role === 'rs' && agent.logo_url) ? (
          <div
            className={`relative overflow-hidden bg-gray-100 shrink-0 ${
              agent.role === 'rs' ? 'h-28 w-28 rounded-2xl border bg-white' : 'h-28 w-28 rounded-full'
            }`}
          >
            <Image
              src={(agent.role === 'rs' && agent.logo_url) || agent.avatar_url}
              alt={agent.full_name}
              fill
              unoptimized={/^https?:\/\//.test((agent.role === 'rs' && agent.logo_url) || agent.avatar_url)}
              className={agent.role === 'rs' ? 'object-contain p-2' : 'object-cover'}
            />
          </div>
        ) : (
          <div className="h-28 w-28 rounded-full bg-gray-200 flex items-center justify-center text-3xl font-semibold shrink-0">
            {agent.full_name.charAt(0)}
          </div>
        )}
        <div>
          <h1 className="text-2xl font-bold">{agent.role === 'rs' ? agent.agency || agent.full_name : agent.full_name}</h1>
          <p className="text-gray-600">
            {agent.role === 'rs' ? `Contact: ${agent.full_name}` : agent.agency}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-700">
            <Stars rating={agent.rating} />
            {agent.review_count > 0
              ? `${agent.rating} out of 5 · ${agent.review_count} ${agent.review_count === 1 ? 'review' : 'reviews'}`
              : 'No review yet'}
          </p>
          {agent.role === 'rs' ? (
            <div className="mt-1 space-y-1 text-sm text-gray-700">
              <p className="text-green-700 flex items-center gap-1">
                <BadgeCheck className="h-4 w-4" /> Real Estate (RS) company · License {agent.license_number || 'not given'}
              </p>
              {agent.certificate_no && (
                <p className="text-xs text-gray-500">
                  Eligibility certificate {agent.certificate_no}{agent.certificate_issuer ? `, issued by ${agent.certificate_issuer}` : ''}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-green-700 flex items-center gap-1 mt-1">
              <BadgeCheck className="h-4 w-4" /> Verified agent · License {agent.license_number}
            </p>
          )}
          <p className="mt-3 text-gray-700 max-w-2xl">{agent.bio}</p>
          <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
            {agent.email && <a href={`mailto:${agent.email}`} className="flex items-center gap-1 hover:underline"><Mail className="h-4 w-4" />{agent.email}</a>}
            {agent.phone && <a href={`tel:${agent.phone}`} className="flex items-center gap-1 hover:underline"><Phone className="h-4 w-4" />{agent.phone}</a>}
            {agent.role === 'rs' && agent.website && (
              <a href={agent.website} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline">
                <Globe className="h-4 w-4" />{agent.website.replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
        </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 rounded-lg border p-6" data-testid="agent-reviews">
          <h2 className="text-xl font-semibold">Reviews ({agent.review_count})</h2>
          {agent.review_count > 0 && (
            <p className="mt-1 flex items-center gap-2 text-sm text-gray-700">
              <Stars rating={agent.rating} /> {`${agent.rating} out of 5`}
            </p>
          )}
          {agent.reviews.length === 0 ? (
            <p className="mt-3 text-sm text-gray-600">No review yet. If you worked with this agent, write the first one.</p>
          ) : (
            <ul className="mt-4 space-y-4">
              {agent.reviews.map((review: any) => (
                <li key={review.id} className="border-t pt-4 first:border-t-0 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars rating={review.rating} />
                    <span className="text-sm font-medium">{review.author_name || 'A buyer'}</span>
                    <span className="text-xs text-gray-500">{String(review.created_at).slice(0, 10)}</span>
                  </div>
                  {review.body && <p className="mt-1 text-sm text-gray-700">{review.body}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>

        <div>
          {agent.role === 'rs' && (
            <div className="mb-6">
              <RsMetricsBox
                active={Number(agent.listings || 0)}
                total={Number(agent.total_sites || 0)}
                completed={Number(agent.completed_sales || 0)}
                developing={Number(agent.developing_sites || 0)}
              />
            </div>
          )}
          {!user ? (
            <div className="rounded-lg border p-5">
              <h3 className="font-semibold">Worked with {agent.full_name.split(' ')[0]}?</h3>
              <p className="mt-1 text-sm text-gray-600">Log in to leave a review and help the next buyer.</p>
              <Link href="/login" className="mt-3 inline-block text-sm font-medium underline">Log in to write a review</Link>
            </div>
          ) : user.id === agent.id ? (
            <div className="rounded-lg border p-5 text-sm text-gray-600">This is your profile. Buyers can review you here.</div>
          ) : (
            <ReviewForm agentId={agent.id} agentName={agent.full_name.split(' ')[0]} />
          )}
        </div>
      </div>

      <h2 className="text-2xl font-bold mt-10 mb-4">Listings by {agent.full_name.split(' ')[0]} ({agent.properties.length})</h2>
      {agent.properties.length === 0 ? (
        <p className="text-gray-600">This agent has no active listing right now.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {agent.properties.map((property: any) => <PropertyCard key={property.id} property={property} />)}
        </div>
      )}
    </div>
  );
}
