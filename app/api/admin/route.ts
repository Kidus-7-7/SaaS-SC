import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { setPropertyStatus, setAdStatus, getProperty, getAd, adHasCompletedPayment, adminOverview, deleteProperty, findUserById, setRsStatus, deleteRsAccount } from '@/lib/db';
import { adSlotLabel } from '@/lib/utils/ads';
import { alertMatchingSearches } from '@/lib/alerts';
import { notifyUser } from '@/lib/notify';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  return NextResponse.json(adminOverview());
}

export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });

  const body = await request.json();
  const action = String(body.action || '');
  const id = String(body.id || '');

      if (action === 'approve_listing' || action === 'reject_listing') {
    const property = getProperty(id);
    if (!property) return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    const approved = action === 'approve_listing';
    setPropertyStatus(id, approved ? 'available' : 'rejected');

    // Tell the owner what happened.
    if (property.owner_id) {
      void notifyUser(String(property.owner_id), {
        kind: 'listing_status',
        subject: approved ? `Your listing is live: ${property.title}` : `Your listing was not approved: ${property.title}`,
        text: approved
          ? `"${property.title}" is now visible to buyers on Addis Balebet.`
          : `"${property.title}" was not approved. Please review and resubmit.`,
      }).catch(() => {});
    }

    // A listing that just went live may match saved searches: tell those buyers.
    if (approved) {
      const alerts = await alertMatchingSearches(id).catch(() => ({ matched: 0, sent: 0, emailReady: false }));
      return NextResponse.json({ ok: true, alerts });
    }
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete_listing') {
    deleteProperty(id);
    return NextResponse.json({ ok: true });
  }

  if (action === 'approve_rs' || action === 'reject_rs') {
    const target = findUserById(id);
    if (!target || target.role !== 'rs') {
      return NextResponse.json({ error: 'RS account not found.' }, { status: 404 });
    }
    const approved = action === 'approve_rs';
    setRsStatus(id, approved ? 'approved' : 'rejected');
    const company = target.agency || target.full_name;
    void notifyUser(id, {
      kind: 'rs_status',
      subject: approved ? 'Your Real Estate (RS) account is approved' : 'Your Real Estate (RS) account was not approved',
      text: approved
        ? `An admin approved ${company}. You can now add listings and book ads on Addis Balebet.`
        : `An admin did not approve ${company}. Contact support@addisbalebet.com if you have questions.`,
    }).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete_rs') {
    const target = findUserById(id);
    if (!target || target.role !== 'rs') {
      return NextResponse.json({ error: 'RS account not found.' }, { status: 404 });
    }
    deleteRsAccount(id);
    return NextResponse.json({ ok: true });
  }

  if (action === 'approve_ad' || action === 'reject_ad') {
    const approved = action === 'approve_ad';
    const ad = getAd(id);
    // An ad booked by an RS account goes live only after its payment is complete.
    if (approved && ad) {
      const owner = ad.user_id ? findUserById(String(ad.user_id)) : null;
      const unpaidRsAd = owner?.role === 'rs' && !adHasCompletedPayment(id);
      const unpaidStatus = ad.status === 'pending_payment' || ad.status === 'payment_failed';
      if (unpaidRsAd || unpaidStatus) {
        return NextResponse.json(
          { error: 'This ad has not been paid yet. The RS account must pay for it from the RS dashboard before the ad can go live.' },
          { status: 400 },
        );
      }
    }
    setAdStatus(id, approved ? 'active' : 'rejected');
    // Tell the RS account that booked the ad.
    if (ad?.user_id) {
      void notifyUser(String(ad.user_id), {
        kind: 'ad_status',
        subject: approved ? `Your ad is live: ${ad.title}` : `Your ad was not approved: ${ad.title}`,
        text: approved
          ? `"${ad.title}" is now showing in the ${adSlotLabel(String(ad.slot))} spot for one month.`
          : `"${ad.title}" was not approved. Contact support@addisbalebet.com if you have questions.`,
      }).catch(() => {});
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
