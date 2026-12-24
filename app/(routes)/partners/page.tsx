import Link from 'next/link';
import { Handshake, Landmark, Paintbrush, Truck, Sofa, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';

const categories = [
  { icon: Landmark, title: 'Banks and microfinance', text: 'Mortgage and home loan offers shown beside listings.' },
  { icon: ShieldCheck, title: 'Insurance', text: 'Property and contents cover for new owners.' },
  { icon: Paintbrush, title: 'Renovation and paint', text: 'Reach buyers in the first weeks after a purchase.' },
  { icon: Sofa, title: 'Furniture and fittings', text: 'Promote full room sets and delivery offers.' },
  { icon: Truck, title: 'Movers and storage', text: 'Get leads from renters who are about to move.' },
  { icon: Handshake, title: 'Agencies and developers', text: 'List a full project or place your agents on the platform.' },
];

export default function PartnersPage() {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-bold">Partners</h1>
        <p className="text-gray-600 mt-2">
          A property move needs more than a listing. We work with the businesses that help a family settle into a new home.
        </p>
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
          <h2 className="text-xl font-semibold">Partner benefits</h2>
          <ul className="mt-3 space-y-2 text-sm text-gray-700 list-disc list-inside">
            <li>Placement on the pages buyers use most.</li>
            <li>Monthly view and click report for your card.</li>
            <li>Ad credits with the Business plan.</li>
            <li>Co-branded content in the market notes.</li>
          </ul>
          <div className="mt-5 flex gap-3">
            <Link href="/advertise"><Button>Book a placement</Button></Link>
            <Link href="/pricing"><Button variant="outline">Business plan</Button></Link>
          </div>
        </div>

        <div className="rounded-lg border p-6 bg-gray-50">
          <h2 className="text-xl font-semibold">Become a partner</h2>
          <p className="text-sm text-gray-600 mt-2">
            Send your company name, the service you offer and the cities you cover. Our partnerships team replies within
            three working days.
          </p>
          <a href="mailto:partners@addisbalebet.com?subject=Partnership%20request" className="inline-block mt-4">
            <Button variant="outline">partners@addisbalebet.com</Button>
          </a>
          <p className="text-xs text-gray-500 mt-4">
            We review each partner for a valid trade licence before we show their offer.
          </p>
        </div>
      </div>
    </div>
  );
}
