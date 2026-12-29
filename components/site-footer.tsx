import Link from 'next/link';
import { Building2 } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-[#0b1f1a] text-white/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-2 md:col-span-1 space-y-4">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-white">
                <Building2 className="h-5 w-5" />
              </span>
              <span className="font-display text-[17px] font-extrabold tracking-tight text-white">Addis Balebet</span>
            </Link>
            <p className="text-sm leading-relaxed">
              The property marketplace for Ethiopia. Find, rent, sell and talk to trusted agents.
            </p>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">Properties</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link href="/properties/list/buy" className="hover:text-white transition-colors">Buy a home</Link></li>
              <li><Link href="/properties/list/rent" className="hover:text-white transition-colors">Rent a home</Link></li>
              <li><Link href="/sell" className="hover:text-white transition-colors">List your property</Link></li>
              <li><Link href="/agents" className="hover:text-white transition-colors">Find an agent</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">Company</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link href="/about" className="hover:text-white transition-colors">About</Link></li>
              <li><Link href="/partners" className="hover:text-white transition-colors">Partners</Link></li>
              <li><Link href="/advertise" className="hover:text-white transition-colors">Advertise</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/40">Account</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link href="/signup" className="hover:text-white transition-colors">Create account</Link></li>
              <li><Link href="/dashboard" className="hover:text-white transition-colors">Dashboard</Link></li>
              <li><Link href="/pricing" className="hover:text-white transition-colors">Plans</Link></li>
              <li><Link href="/community" className="hover:text-white transition-colors">Community</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-sm">© {new Date().getFullYear()} Addis Balebet. All rights reserved.</p>
          <p className="text-sm">Addis Ababa, Ethiopia</p>
        </div>
      </div>
    </footer>
  );
}
