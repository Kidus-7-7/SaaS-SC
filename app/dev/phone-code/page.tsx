import Link from 'next/link';
import { notFound } from 'next/navigation';
import { devPhoneCodesView } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Test codes | Addis Balebet', robots: { index: false } };

export default function DevPhoneCodePage() {
  if (process.env.NODE_ENV === 'production') notFound();
  const rows = devPhoneCodesView();

  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <h1 className="text-2xl font-semibold text-gray-900">Test phone codes</h1>
      <p className="mt-2 text-sm text-gray-600">
        This page only exists on the test copy. It shows the codes that the server printed instead of
        sending a text message. On the live site it does not exist.
      </p>

      {rows.length === 0 ? (
        <p className="mt-8 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-700">
          No code yet. Sign up first, then come back to this page.
        </p>
      ) : (
        <table className="mt-8 w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-gray-500">
              <th className="py-2 font-medium">Phone</th>
              <th className="py-2 font-medium">Code</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.phone} className="border-b border-gray-100">
                <td className="py-3 text-gray-700">{row.phone}</td>
                <td className="py-3 font-mono text-lg tracking-widest text-gray-900">{row.code}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="mt-8 flex gap-4 text-sm">
        <Link href="/signup" className="underline">
          Back to sign up
        </Link>
        <a href="/dev/phone-code" className="underline">
          Refresh
        </a>
      </div>
    </main>
  );
}
