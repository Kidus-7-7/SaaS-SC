import Image from 'next/image';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { listAllAds, stats } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';
import { AdRequestForm } from '@/components/advertise/ad-request-form';
import { Button } from '@/components/ui/button';
import { AD_SLOTS } from '@/lib/utils/ads';

const slots = AD_SLOTS.map((slot) => ({ name: slot.label, price: slot.price, detail: slot.detail }));

export default async function AdvertisePage() {
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').advertise;
  const user = await getSessionUser();
  const counts = stats();
  const live = listAllAds().filter((ad: any) => ad.status === 'active');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="text-gray-600 mt-2">{t.subtitle}</p>
      </div>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          [t.monthlyVisitors, '18,400'],
          [t.activeListings, String(counts.properties)],
          [t.verifiedAgents, String(counts.agents)],
          [t.communityTopics, String(counts.topics)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border p-4">
            <p className="text-sm text-gray-600">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-4">
        {slots.map((slot) => (
          <div key={slot.name} className="rounded-lg border p-5">
            <h2 className="font-semibold">{slot.name}</h2>
            <p className="text-2xl font-bold mt-2">{slot.price.toLocaleString()} ETB<span className="text-sm font-normal text-gray-500"> {t.perMonth}</span></p>
            <p className="text-sm text-gray-600 mt-2">{slot.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-3">{t.bookASlot}</h2>
          {user?.role === 'rs' ? (
            <div className="rounded-lg border p-5 text-sm text-gray-700 space-y-2">
              {user.rs_status === 'approved' ? (
                <>
                  <p className="font-medium text-gray-900">{t.bookAndPayFromRs}</p>
                  <p>{t.rsBookSlot}</p>
                </>
              ) : (
                <>
                  <p className="font-medium text-gray-900">{t.rsWaitingApproval}</p>
                  <p>{t.rsBookAfterApproval}</p>
                </>
              )}
              <Link href="/dashboard/rs" className="inline-block">
                <Button>{t.openRsDashboard}</Button>
              </Link>
            </div>
          ) : (
            <AdRequestForm
              loggedIn={Boolean(user)}
              allowed={canPublishAds(user)}
              rsPending={false}
            />
          )}
          <div className="mt-6 rounded-lg border p-5">
            <h3 className="font-semibold">{t.currentSponsors}</h3>
            <div className="mt-3 space-y-3">
              {live.length === 0 && <p className="text-sm text-gray-600">{t.noLiveCampaign}</p>}
              {live.map((ad: any) => (
                <div key={ad.id} className="flex items-center gap-3">
                  {ad.image_url && (
                    <div className="relative h-12 w-12 rounded overflow-hidden bg-gray-100 shrink-0">
                      <Image src={ad.image_url} alt={ad.title} fill unoptimized={/^https?:\/\//.test(ad.image_url)} className="object-cover" />
                    </div>
                  )}
                  <div>
                    <p className="font-medium text-sm">{ad.advertiser}</p>
                    <p className="text-xs text-gray-600">{ad.title} · {ad.slot}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-lg border p-6 bg-gray-50">
          <h2 className="text-xl font-semibold">{t.howItWorks}</h2>
          <ol className="mt-3 space-y-3 text-sm text-gray-700 list-decimal list-inside">
            <li>{t.step1}</li>
            <li>{t.step2}</li>
            <li>{t.step3}</li>
            <li>{t.step4}</li>
          </ol>
          <p className="mt-4 text-sm text-gray-600">
{t.customPackage}
          </p>
        </div>
      </div>
    </div>
  );
}
