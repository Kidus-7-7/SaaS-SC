import Link from 'next/link';
import { cookies } from 'next/headers';
import { Handshake, Landmark, Paintbrush, Truck, Sofa, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getDictionary, isLang } from '@/lib/i18n';

export default async function PartnersPage() {
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').partners;
  const categories = [
    { icon: Landmark, title: t.banksAndMicrofinance, text: t.banksText },
    { icon: ShieldCheck, title: t.insurance, text: t.insuranceText },
    { icon: Paintbrush, title: t.renovationAndPaint, text: t.renovationText },
    { icon: Sofa, title: t.furnitureAndFittings, text: t.furnitureText },
    { icon: Truck, title: t.moversAndStorage, text: t.moversText },
    { icon: Handshake, title: t.agenciesAndDevelopers, text: t.agenciesText },
  ];
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold">{t.title}</h1>
        <p className="text-gray-600 mt-2">{t.subtitle}</p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {categories.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-lg border p-5">
            <Icon className="h-6 w-6" />
            <h2 className="font-semibold mt-3">{title}</h2>
            <p className="text-sm text-gray-600 mt-1">{text}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg border p-6">
          <h2 className="text-xl font-semibold">{t.partnerBenefits}</h2>
          <ul className="mt-3 space-y-2 text-sm text-gray-700 list-disc list-inside">
            <li>{t.placementOnPages}</li>
            <li>{t.monthlyReport}</li>
            <li>{t.adCredits}</li>
            <li>{t.cobrandedContent}</li>
          </ul>
          <div className="mt-5 flex gap-3">
            <Link href="/advertise"><Button>{t.bookPlacement}</Button></Link>
          </div>
        </div>

        <div className="rounded-lg border p-6 bg-gray-50">
          <h2 className="text-xl font-semibold">{t.becomePartner}</h2>
          <p className="text-sm text-gray-600 mt-2">{t.becomePartnerBody}</p>
          <a href="mailto:partners@addisbalebet.com?subject=Partnership%20request" className="inline-block mt-4">
            <Button variant="outline">{t.emailPartners}</Button>
          </a>
          <p className="text-xs text-gray-500 mt-4">
{t.reviewLicence}
          </p>
        </div>
      </div>
    </div>
  );
}
