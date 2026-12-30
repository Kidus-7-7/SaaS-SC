import Link from 'next/link';
import { cookies } from 'next/headers';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, Phone, MapPin } from 'lucide-react';
import { getDictionary, isLang } from '@/lib/i18n';

export default async function ContactPage() {
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').contact;
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-900">{t.title}</h1>
          <p className="mt-3 text-lg text-gray-600">{t.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-6">
              <MapPin className="h-6 w-6" />
              <h3 className="text-lg font-semibold mt-3">{t.visitUs}</h3>
              <p className="text-gray-600 mt-1">{t.address}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <Mail className="h-6 w-6" />
              <h3 className="text-lg font-semibold mt-3">{t.emailUs}</h3>
              <a href="mailto:info@addisbalebet.com" className="text-gray-600 mt-1 underline">info@addisbalebet.com</a>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <Phone className="h-6 w-6" />
              <h3 className="text-lg font-semibold mt-3">{t.callUs}</h3>
              <a href="tel:+251911234567" className="text-gray-600 mt-1 underline">+251 911 234 567</a>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 rounded-lg border bg-white p-6 text-center">
          <p className="text-gray-700">{t.specificHome}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-4 text-sm font-medium">
            <Link href="/properties/list/buy" className="underline">{t.browseProperties}</Link>
            <Link href="/advertise" className="underline">{t.advertiseWithUs}</Link>
            <Link href="/community" className="underline">{t.askCommunity}</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
