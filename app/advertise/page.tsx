import Image from 'next/image';
import Link from 'next/link';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { listAllAds, stats } from '@/lib/db';
import { AdRequestForm } from '@/components/advertise/ad-request-form';
import { Button } from '@/components/ui/button';
import { AD_SLOTS } from '@/lib/utils/ads';

const slots = AD_SLOTS.map((slot) => ({ name: slot.label, price: slot.price, detail: slot.detail }));

export default async function AdvertisePage() {
  const user = await getSessionUser();
  const counts = stats();
  const live = listAllAds().filter((ad: any) => ad.status === 'active');

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold">Advertise to Ethiopian home buyers</h1>
        <p className="text-gray-600 mt-2">
          Reach people while they search for a home. Banks, paint shops, furniture stores, movers, insurers and
          renovation companies can place a card on the pages that matter.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          ['Monthly visitors', '18,400'],
          ['Active listings', String(counts.properties)],
          ['Verified agents', String(counts.agents)],
          ['Community topics', String(counts.topics)],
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
            <p className="text-2xl font-bold mt-2">{slot.price.toLocaleString()} ETB<span className="text-sm font-normal text-gray-500"> / month</span></p>
            <p className="text-sm text-gray-600 mt-2">{slot.detail}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-3">Book a slot</h2>
          {user?.role === 'rs' ? (
            <div className="rounded-lg border p-5 text-sm text-gray-700 space-y-2">
              {user.rs_status === 'approved' ? (
                <>
                  <p className="font-medium text-gray-900">Book and pay from your RS dashboard</p>
                  <p>
                    Real Estate (RS) accounts book a slot, pay for it, and then it goes to admin review. A slot goes live
                    only after the payment.
                  </p>
                </>
              ) : (
                <>
                  <p className="font-medium text-gray-900">Your RS account is waiting for admin approval</p>
                  <p>You can book and pay for an ad in your RS dashboard after an admin approves your account.</p>
                </>
              )}
              <Link href="/dashboard/rs" className="inline-block">
                <Button>Open my RS dashboard</Button>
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
            <h3 className="font-semibold">Current sponsors</h3>
            <div className="mt-3 space-y-3">
              {live.length === 0 && <p className="text-sm text-gray-600">No live campaign right now.</p>}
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
          <h2 className="text-xl font-semibold">How it works</h2>
          <ol className="mt-3 space-y-3 text-sm text-gray-700 list-decimal list-inside">
            <li>Choose the type of ad and the placement. Add your headline and image.</li>
            <li>Our team reviews the creative and confirms the slot.</li>
            <li>Pay by Chapa or Telebirr for the first month.</li>
            <li>Your card goes live and you get a monthly view and click report.</li>
          </ol>
          <p className="mt-4 text-sm text-gray-600">
            Need a custom package or a sponsored listing? Write to partners@addisbalebet.com.
          </p>
        </div>
      </div>
    </div>
  );
}
