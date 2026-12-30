'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Building2, Menu, X, MessageSquare, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type NavUser = { id: string; full_name: string; role: 'user' | 'agent' | 'rs' | 'admin' } | null;

const links = [
  { href: '/properties/list/buy', label: 'Buy' },
  { href: '/properties/list/rent', label: 'Rent' },
  { href: '/properties/map', label: 'Map' },
  { href: '/agents', label: 'Agents' },
  { href: '/market', label: 'Market' },
  { href: '/community', label: 'Community' },
  { href: '/advertise', label: 'Advertise' },
  { href: '/pricing', label: 'Pricing' },
];

export function Nav({ user }: { user: NavUser }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  };

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');

  return (
    <header className="sticky top-0 z-40 border-b border-black/5 bg-white/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-card">
              <Building2 className="h-5 w-5" />
            </span>
            <span className="font-display text-[17px] font-extrabold tracking-tight">Addis Balebet</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-0.5">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 py-2 rounded-full text-[13px] font-medium transition-colors ${
                  isActive(link.href)
                    ? 'bg-primary/10 text-primary'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-1.5">
            {user ? (
              <>
                <Link href="/messages" className="px-3 py-2 rounded-full text-[13px] font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900">
                  Messages
                </Link>
                <Link href={user.role === 'rs' ? '/dashboard/rs' : '/dashboard'} className="px-3 py-2 rounded-full text-[13px] font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900">
                  {user.role === 'rs' ? 'RS Dashboard' : 'Dashboard'}
                </Link>
                {user.role === 'admin' && (
                  <Link href="/admin" className="px-3 py-2 rounded-full text-[13px] font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900">
                    Admin
                  </Link>
                )}
                <span className="text-[13px] text-gray-500 max-w-[120px] truncate">{user.full_name}</span>
                <Button variant="outline" size="sm" className="rounded-full" onClick={logout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="rounded-full text-gray-700">
                    Log in
                  </Button>
                </Link>
                <Link href="/signup">
                  <Button size="sm" className="rounded-full px-4 shadow-card">
                    Sign up
                  </Button>
                </Link>
              </>
            )}
          </div>

          <button
            className="lg:hidden inline-flex items-center justify-center rounded-xl p-2 hover:bg-gray-100"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {open && (
          <div className="lg:hidden border-t border-black/5 py-3 space-y-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={`block px-3 py-2 rounded-xl text-base font-medium ${
                  isActive(link.href) ? 'bg-primary/10 text-primary' : 'hover:bg-gray-100'
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="pt-2 mt-2 border-t border-black/5 space-y-1">
              {user ? (
                <>
                  <Link href={user.role === 'rs' ? '/dashboard/rs' : '/dashboard'} onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-base hover:bg-gray-100">
                    <LayoutDashboard className="h-4 w-4" /> {user.role === 'rs' ? 'RS Dashboard' : 'Dashboard'}
                  </Link>
                  <Link href="/messages" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-xl text-base hover:bg-gray-100">
                    <MessageSquare className="h-4 w-4" /> Messages
                  </Link>
                  {user.role === 'admin' && (
                    <Link href="/admin" onClick={() => setOpen(false)} className="block px-3 py-2 rounded-xl text-base hover:bg-gray-100">
                      Admin
                    </Link>
                  )}
                  <button onClick={logout} className="block w-full text-left px-3 py-2 rounded-xl text-base hover:bg-gray-100">
                    Log out ({user.full_name})
                  </button>
                </>
              ) : (
                <>
                  <Link href="/login" onClick={() => setOpen(false)} className="block px-3 py-2 rounded-xl text-base hover:bg-gray-100">
                    Log in
                  </Link>
                  <Link href="/signup" onClick={() => setOpen(false)} className="block px-3 py-2 rounded-xl text-base font-semibold text-primary hover:bg-primary/5">
                    Sign up
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
