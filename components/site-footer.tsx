import Link from 'next/link';
import { Building2 } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="border-t bg-white mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <Link href="/" className="flex items-center gap-2">
              <Building2 className="h-6 w-6" />
              <span className="text-lg font-bold">Addis Balebet</span>
            </Link>
            <p className="text-sm text-gray-600">
              The property marketplace for Ethiopia. Find, rent, sell and talk to trusted agents.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-900">Properties</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link href="/properties/list/buy" className="text-gray-600 hover:text-gray-900">Buy a home</Link></li>
              <li><Link href="/properties/list/rent" className="text-gray-600 hover:text-gray-900">Rent a home</Link></li>
              <li><Link href="/sell" className="text-gray-600 hover:text-gray-900">List your property</Link></li>
              <li><Link href="/agents" className="text-gray-600 hover:text-gray-900">Find an agent</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-900">Company</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link href="/about" className="text-gray-600 hover:text-gray-900">About</Link></li>
              <li><Link href="/partners" className="text-gray-600 hover:text-gray-900">Partners</Link></li>
              <li><Link href="/advertise" className="text-gray-600 hover:text-gray-900">Advertise</Link></li>
              <li><Link href="/contact" className="text-gray-600 hover:text-gray-900">Contact</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-900">Account</h3>
            <ul className="mt-4 space-y-3 text-sm">
              <li><Link href="/signup" className="text-gray-600 hover:text-gray-900">Create account</Link></li>
              <li><Link href="/dashboard" className="text-gray-600 hover:text-gray-900">Dashboard</Link></li>
              <li><Link href="/pricing" className="text-gray-600 hover:text-gray-900">Plans</Link></li>
              <li><Link href="/community" className="text-gray-600 hover:text-gray-900">Community</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t pt-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p className="text-sm text-gray-600">© {new Date().getFullYear()} Addis Balebet. All rights reserved.</p>
          <p className="text-sm text-gray-600">Addis Ababa, Ethiopia</p>
        </div>
      </div>
    </footer>
  );
}
