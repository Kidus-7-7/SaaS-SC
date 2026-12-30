import Link from 'next/link';
import { Check } from 'lucide-react';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';
import { listPlans, mySubscription, plansActive } from '@/lib/db';
import { getDictionary, isLang } from '@/lib/i18n';
import { PlanButton } from '@/components/pricing/plan-button';
import { chapaConfigured } from '@/lib/chapa';

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ payment?: string }> }) {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').pricing;
  const plans = listPlans();
  const subscription = user ? mySubscription(user.id) : null;
  const paid = (await searchParams).payment;
  const open = !plansActive();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-4xl font-bold">{t.title}</h1>
        <p className="text-gray-600 mt-3">
          {open ? t.openSubtitle : t.closedSubtitle}
        </p>
        {open && (
          <p className="mt-4 text-sm text-blue-800 bg-blue-50 border border-blue-200 rounded-md inline-block px-3 py-1">
            {t.openBadge}
          </p>
        )}
        {paid === 'success' && (
          <p className="mt-4 text-sm text-green-800 bg-green-50 border border-green-200 rounded-md inline-block px-3 py-1">
            {t.paymentSuccess}
          </p>
        )}
        {paid === 'failed' && (
          <p className="mt-4 text-sm text-red-800 bg-red-50 border border-red-200 rounded-md inline-block px-3 py-1">
            {t.paymentFailed}
          </p>
        )}
        {subscription && (
          <p className="mt-4 text-sm text-green-800 bg-green-50 border border-green-200 rounded-md inline-block px-3 py-1">
            {t.currentPlan.replace('{name}', subscription.plan_name).replace('{date}', new Date(subscription.current_period_end).toLocaleDateString())}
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
                {open ? t.freeNow : plan.price === 0 ? t.free : `${plan.price.toLocaleString()} ETB`}
                {!open && plan.price > 0 && <span className="text-sm font-normal text-gray-500">{t.perMonth}</span>}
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
                    <span className="block w-full text-center rounded-md border py-2 text-sm font-medium hover:bg-gray-50">{t.loginToChoose}</span>
                  </Link>
                ) : open ? (
                  <PlanButton planCode={plan.code} label={t.includedForEveryone} variant="outline" disabled />
                ) : current ? (
                  <PlanButton planCode={plan.code} label={t.currentPlanBtn} variant="outline" disabled />
                ) : (
                  <PlanButton planCode={plan.code} label={plan.price === 0 ? t.useThisPlan : t.subscribe} variant={plan.code === 'premium' ? 'default' : 'outline'} />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-lg border p-5">
          <h3 className="font-semibold">{t.paymentMethods}</h3>
          <p className="text-sm text-gray-600 mt-2">
            {t.paymentMethodsBody}
            {!chapaConfigured() && ` ${t.paymentNotOn}`}
          </p>
        </div>
        <div className="rounded-lg border p-5">
          <h3 className="font-semibold">{t.commission}</h3>
          <p className="text-sm text-gray-600 mt-2">{t.commissionBody}</p>
        </div>
        <div className="rounded-lg border p-5">
          <h3 className="font-semibold">{t.advertising}</h3>
          <p className="text-sm text-gray-600 mt-2">{t.advertisingBody}</p>
        </div>
      </div>
    </div>
  );
}
