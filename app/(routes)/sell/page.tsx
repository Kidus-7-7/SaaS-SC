import Link from 'next/link';
import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getSessionUser, canPublishAds } from '@/lib/auth';
import { getDictionary, isLang } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { SellForm } from '@/components/sell/sell-form';

export default async function SellPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');
  const cookieStore = await cookies();
  const lang = isLang(cookieStore.get('lang')?.value) ? cookieStore.get('lang')!.value : 'en';
  const t = getDictionary(lang as 'en' | 'am').sell;

  if (user.role === 'rs' && user.rs_status !== 'approved') {
    const rejected = user.rs_status === 'rejected';
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">
          {rejected ? t.rsNotApproved : t.rsPending}
        </h1>
        <p className="text-gray-600 mt-2">
          {rejected
            ? t.rsRejectedMsg
            : t.rsPendingMsg}
        </p>
        <div className="mt-6">
          <Link href="/dashboard/rs"><Button variant="outline">{t.backToRsDashboard}</Button></Link>
        </div>
      </div>
    );
  }

  if (!canPublishAds(user)) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{t.rsOnly}</h1>
        <p className="text-gray-600 mt-2">
          {t.rsOnlyMsg}
        </p>
        <p className="text-gray-600 mt-2">
          {t.yourAccountIs} {user.role === 'agent' ? t.accountAgent : t.accountBuyer}. {t.makeNewRs}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link href="/signup"><Button>{t.signUpAsRs}</Button></Link>
          <Link href="/dashboard"><Button variant="outline">{t.backToDashboard}</Button></Link>
        </div>
      </div>
    );
  }

  return <SellForm />;
}
