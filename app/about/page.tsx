import { cookies } from 'next/headers';
import { getDictionary, isLang } from '@/lib/i18n';

export default async function AboutPage() {
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').about;
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h1 className="text-3xl font-bold text-gray-900">{t.title}</h1>
          <p className="mt-4 text-lg text-gray-600">{t.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold mb-4">{t.ourMission}</h2>
              <p className="text-gray-600">{t.missionBody}</p>
            </div>

            <div>
              <h2 className="text-2xl font-semibold mb-4">{t.ourVision}</h2>
              <p className="text-gray-600">{t.visionBody}</p>
            </div>

            <div>
              <h2 className="text-2xl font-semibold mb-4">{t.ourValues}</h2>
              <ul className="list-disc list-inside text-gray-600 space-y-2">
                <li>{t.transparency}</li>
                <li>{t.excellence}</li>
                <li>{t.innovation}</li>
                <li>{t.integrity}</li>
                <li>{t.customerSatisfaction}</li>
              </ul>
            </div>
          </div>

          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-semibold mb-4">{t.whyChooseUs}</h2>
              <div className="space-y-4">
                <div className="bg-white p-4 rounded-lg shadow-sm">
                  <h3 className="font-semibold mb-2">{t.comprehensiveListings}</h3>
                  <p className="text-gray-600">{t.comprehensiveListingsBody}</p>
                </div>
                <div className="bg-white p-4 rounded-lg shadow-sm">
                  <h3 className="font-semibold mb-2">{t.verifiedAgents}</h3>
                  <p className="text-gray-600">{t.verifiedAgentsBody}</p>
                </div>
                <div className="bg-white p-4 rounded-lg shadow-sm">
                  <h3 className="font-semibold mb-2">{t.marketInsights}</h3>
                  <p className="text-gray-600">{t.marketInsightsBody}</p>
                </div>
                <div className="bg-white p-4 rounded-lg shadow-sm">
                  <h3 className="font-semibold mb-2">{t.securePlatform}</h3>
                  <p className="text-gray-600">{t.securePlatformBody}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}