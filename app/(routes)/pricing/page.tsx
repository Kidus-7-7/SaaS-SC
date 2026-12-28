import Link from 'next/link';
import { Check } from 'lucide-react';
import { getSessionUser } from '@/lib/auth';
import { listPlans, mySubscription, plansActive } from '@/lib/db';
import { PlanButton } from '@/components/pricing/plan-button';
import { chapaConfigured } from '@/lib/chapa';

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const user = await getSessionUser();
  const plans = listPlans();
  const subscription = user ? mySubscription(user.id) : null;
  const paid = (await searchParams).payment;
  const open = !plansActive();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-4xl font-bold">Plans for every property business</h1>
        <p className="text-gray-600 mt-3">
          {open
            ? 'Plans are off for now. Every account has all the features. Add any number of listings. No payment is needed.'
            : 'Free for buyers, renters and owners. Agents and agencies pay for reach, analytics and advertising.'}
        </p>
        {open && (
          <p className="mt-4 text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded-md inline-block px-3 py-1">
            You do not need a plan. All listed features are open to everyone.
          </p>
        )}
        {paid === 'success' && (
          <p className="mt-4 text-sm text-green-800 bg-green-50 border border-green-200 rounded-md inline-block px-3 py-1">
            Payment received. Your new plan is active.
          </p>
        )}
        {paid === 'failed' && (
          <p className="mt-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md inline-block px-3 py-1">
            The payment did not complete. You were not charged for a new plan.
          </p>
        )}
        {subscription && (
          <p className="mt-4 text-sm text-green-800 bg-green-50 border border-green-200 rounded-md inline-block px-3 py-1">
            You are on the {subscription.plan_name} plan, active until {new Date(subscription.current_period_end).toLocaleDateString()}.
          </p>
        )}
      </div>

      <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan: any) => {
          const current = subscription?.plan_code === plan.code;
          return (
            <div key={plan.code} className={`rounded-lg border p-6 flex flex-col ${plan.code === 'premium' ? 'border-black shadow-sm' : ''}`}>
              <h2 className="text-xl font-bold">{plan.name}</h2>
              <p className="text-sm text-gray-600 mt-1">{plan.description}</p>
              <p className="text-3xl font-bold mt-4">
                {open ? 'Free now' : plan.price === 0 ? 'Free' : `${plan.price.toLocaleString()} ETB`}
                {!open && plan.price > 0 && <span className="text-sm font-normal text-gray-500"> / month</span>}
              </p>
              <ul className="mt-5 space-y-2 flex-1">
                {plan.features.map((feature: string) => (
                  <li key={feature} className="flex items-start gap-2 text-sm">
                    <Check className="h-4 w-4 mt-0.5 text-green-600 shrink-0" /> {feature}
                  </li>
                ))}
              </ul>
              <div className="mt-6">
                {!user ? (
                  <Link href="/login" className="block">
                    <span className="block w-full text-center rounded-md border py-2 text-sm font-medium hover:bg-gray-50">Log in to choose</span>
                  </Link>
                ) : open ? (
                  <PlanButton planCode={plan.code} label="Included for everyone" variant="outline" disabled />
                ) : current ? (
                  <PlanButton planCode={plan.code} label="Current plan" variant="outline" disabled />
                ) : (
                  <PlanButton planCode={plan.code} label={plan.price === 0 ? 'Use this plan' : 'Subscribe'} variant={plan.code === 'premium' ? 'default' : 'outline'} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-lg border p-5">
          <h3 className="font-semibold">Payment methods</h3>
          <p className="text-sm text-gray-600 mt-2">
            Paid plans use Chapa. You pay with Telebirr, CBE Birr, M-Pesa, a bank card or another method on the Chapa page.
            {!chapaConfigured() && ' Online payment is not switched on for this server yet.'}
          </p>
        </div>
        <div className="rounded-lg border p-5">
          <h3 className="font-semibold">Commission on closed deals</h3>
          <p className="text-sm text-gray-600 mt-2">A small success fee applies when a sale or rental is completed through the platform. Large deals use a lower rate.</p>
        </div>
        <div className="rounded-lg border p-5">
          <h3 className="font-semibold">Advertising</h3>
          <p className="text-sm text-gray-600 mt-2">Business accounts get ad credits. Any business can also buy a placement on the <Link href="/advertise" className="underline">advertise page</Link>.</p>
        </div>
      </div>
    </div>
  );
}
