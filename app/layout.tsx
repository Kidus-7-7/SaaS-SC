import type { Metadata } from 'next';
import './globals.css';
import { Inter, Plus_Jakarta_Sans } from 'next/font/google';
import { Nav } from '@/components/nav';
import { SiteFooter } from '@/components/site-footer';
import { getSessionUser } from '@/lib/auth';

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
  return (
    <html lang="en" className={`${inter.variable} ${jakarta.variable}`}>
      <body className="font-sans">
        <Nav user={user ? { id: user.id, full_name: user.full_name, role: user.role } : null} />
        <main className="min-h-[60vh]">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
