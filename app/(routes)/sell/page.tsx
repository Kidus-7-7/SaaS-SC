import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { Button } from '@/components/ui/button';
import { SellForm } from '@/components/sell/sell-form';

export default async function SellPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  if (user.role === 'rs' && user.rs_status !== 'approved') {
    const rejected = user.rs_status === 'rejected';
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">
          {rejected ? 'Your RS account was not approved' : 'Your RS account is waiting for admin approval'}
        </h1>
        <p className="text-gray-600 mt-2">
          {rejected
            ? 'An admin did not approve your Real Estate (RS) account. Contact support@addisbalebet.com if you have questions.'
            : 'An admin will check your license papers. After the approval you can add listings here and book ads.'}
        </p>
        <div className="mt-6">
          <Link href="/dashboard/rs"><Button variant="outline">Back to the RS dashboard</Button></Link>
        </div>
      </div>
    );
  }

  if (!canPublishAds(user)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Real Estate (RS) accounts only</h1>
        <p className="text-gray-600 mt-2">
          Only Real Estate (RS) company accounts and admins can publish ads and listings. Agent accounts cannot
          publish ads.
        </p>
        <p className="text-gray-600 mt-2">
          Your account is a {user.role === 'agent' ? 'real estate agent' : 'buyer, renter or owner'} account.
          Make a new Real Estate company account with your license papers to publish ads.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/signup"><Button>Sign up as a Real Estate company</Button></Link>
          <Link href="/dashboard"><Button variant="outline">Back to dashboard</Button></Link>
        </div>
      </div>
    );
  }

  return <SellForm />;
}
