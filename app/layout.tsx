import type { Metadata } from 'next';
import './globals.css';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { cookies, headers } from 'next/headers';
import { Nav } from '@/components/nav';
import { SiteFooter } from '@/components/site-footer';
import { getSessionUser } from '@/lib/auth';
import { LanguageProvider } from '@/components/language-provider';
import { isLang, type Lang } from '@/lib/i18n';
import { cachedDictionary } from '@/lib/ops/cache';
import { clientIp, getMaintenanceState, isWhitelistedIp } from '@/lib/ops/settings';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-display',
  display: 'swap',
  weight: ['600', '700', '800'],
});

export const metadata: Metadata = {
  title: 'Addis Balebet | Property marketplace for Ethiopia',
  description: 'Find, rent and sell property in Ethiopia. Talk to verified agents, take virtual tours and follow the market.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const raw = cookieStore.get('lang')?.value;
  const lang: Lang = isLang(raw) ? raw : 'en';
  const t = cachedDictionary(lang);

  // Maintenance Mode: regular visitors, RS accounts and agents see the notice.
  // Admins and whitelisted IPs keep using the site so testing can continue.
  const requestHeaders = await headers();
  const maintenance = getMaintenanceState();
  const ip = clientIp(requestHeaders);
  const blocked = maintenance.enabled && user?.role !== 'admin' && !isWhitelistedIp(ip, maintenance.whitelist);

  if (blocked) {
    return (
      <html lang={lang} className={`${inter.variable} ${jakarta.variable}`}>
        <body className="font-sans">
          <LanguageProvider initialLang={lang}>
            <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-16">
              <div className="w-full max-w-lg space-y-4 rounded-xl border bg-white p-8 text-center shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">{t.maintenance.badge}</p>
                <h1 className="text-2xl font-bold">{t.maintenance.title}</h1>
                <p className="whitespace-pre-line text-gray-700">
                  {maintenance.message || t.maintenance.defaultMessage}
                </p>
                {maintenance.until && (
                  <p className="text-sm text-gray-600">
                    {t.maintenance.estimatedReturn}: <span className="font-medium">{maintenance.until}</span>
                  </p>
                )}
                <p className="text-xs text-gray-500">{t.maintenance.adminNote}</p>
              </div>
            </main>
          </LanguageProvider>
        </body>
      </html>
    );
  }

  return (
    <html lang={lang} className={`${inter.variable} ${jakarta.variable}`}>
      <body className="font-sans">
        <LanguageProvider initialLang={lang}>
          <Nav user={user ? { id: user.id, full_name: user.full_name, role: user.role } : null} />
          <main className="min-h-[60vh]">{children}</main>
          <SiteFooter />
        </LanguageProvider>
      </body>
    </html>
  );
}
