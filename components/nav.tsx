'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Building2, Menu, X, MessageSquare, LayoutDashboard } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type NavUser = { id: string; full_name: string; role: 'user' | 'agent' | 'admin' } | null;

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
    <header className="border-b bg-white sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <Building2 className="h-6 w-6" />
            <span className="text-lg font-bold tracking-tight">Addis Balebet</span>
          </Link>

          <nav className="hidden lg:flex items-center gap-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`px-3 py-2 rounded-md text-sm font-medium hover:bg-gray-100 ${
                  isActive(link.href) ? 'bg-gray-100' : 'text-gray-700'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden lg:flex items-center gap-2">
            {user ? (
              <>
                <Link href="/messages" className="px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-100">
                  Messages
                </Link>
                <Link href="/dashboard" className="px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-100">
                  Dashboard
                </Link>
                {user.role === 'admin' && (
                  <Link href="/admin" className="px-3 py-2 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-100">
                    Admin
                  </Link>
                )}
                <span className="text-sm text-gray-500 max-w-[120px] truncate">{user.full_name}</span>
                <Button variant="outline" size="sm" onClick={logout}>
                  Log out
                </Button>
              </>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm">Log in</Button>
                </Link>
                <Link href="/signup">
                  <Button size="sm">Sign up</Button>
                </Link>
              </>
            )}
          </div>

          <button
            className="lg:hidden inline-flex items-center justify-center rounded-md p-2 hover:bg-gray-100"
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>

        {open && (
          <div className="lg:hidden border-t py-3 space-y-1">
            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="block px-3 py-2 rounded-md text-base font-medium hover:bg-gray-100"
              >
                {link.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/dashboard" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-md text-base hover:bg-gray-100">
                  <LayoutDashboard className="h-4 w-4" /> Dashboard
                </Link>
                <Link href="/messages" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 rounded-md text-base hover:bg-gray-100">
                  <MessageSquare className="h-4 w-4" /> Messages
                </Link>
                {user.role === 'admin' && (
                  <Link href="/admin" onClick={() => setOpen(false)} className="block px-3 py-2 rounded-md text-base hover:bg-gray-100">
                    Admin
                  </Link>
                )}
                <button onClick={logout} className="block w-full text-left px-3 py-2 rounded-md text-base hover:bg-gray-100">
                  Log out ({user.full_name})
                </button>
              </>
            ) : (
              <>
                <Link href="/login" onClick={() => setOpen(false)} className="block px-3 py-2 rounded-md text-base hover:bg-gray-100">
                  Log in
                </Link>
                <Link href="/signup" onClick={() => setOpen(false)} className="block px-3 py-2 rounded-md text-base hover:bg-gray-100">
                  Sign up
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
