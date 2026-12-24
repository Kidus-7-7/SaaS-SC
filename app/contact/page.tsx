import Link from 'next/link';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, Phone, MapPin } from 'lucide-react';

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-900">Contact us</h1>
          <p className="mt-3 text-lg text-gray-600">Our team answers from Monday to Saturday, 9:00 to 18:00.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-6">
              <MapPin className="h-6 w-6" />
              <h3 className="text-lg font-semibold mt-3">Visit us</h3>
              <p className="text-gray-600 mt-1">Bole Road, Addis Ababa, Ethiopia</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <Mail className="h-6 w-6" />
              <h3 className="text-lg font-semibold mt-3">Email us</h3>
              <a href="mailto:info@addisbalebet.com" className="text-gray-600 mt-1 underline">info@addisbalebet.com</a>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-6">
              <Phone className="h-6 w-6" />
              <h3 className="text-lg font-semibold mt-3">Call us</h3>
              <a href="tel:+251911234567" className="text-gray-600 mt-1 underline">+251 911 234 567</a>
            </CardContent>
          </Card>
        </div>

        <div className="mt-8 rounded-lg border bg-white p-6 text-center">
          <p className="text-gray-700">
            For a question about a specific home, message the agent from the property page.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-4 text-sm font-medium">
            <Link href="/properties/list/buy" className="underline">Browse properties</Link>
            <Link href="/advertise" className="underline">Advertise with us</Link>
            <Link href="/community" className="underline">Ask the community</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
