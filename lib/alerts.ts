import { markAlertEmailed, recentlyAvailableProperties, recordAlertsForProperty } from '@/lib/db';
import { emailConfigured, sendEmail } from '@/lib/email';
import { formatCurrency } from '@/lib/utils/format';

function siteUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '');
}

/**
 * Find saved searches that match a listing that just went live.
 * Each match is recorded, then one email is sent to the buyer.
 */
export async function alertMatchingSearches(propertyId: string) {
  const matches = recordAlertsForProperty(propertyId);
  let sent = 0;
  const reasons: string[] = [];
  const base = siteUrl();

  for (const match of matches) {
    const price = `${formatCurrency(match.property_price)}`;
    const text = [
      `Hello ${match.user_name},`,
      '',
      `A new home matches your saved search "${match.search_name}".`,
      '',
      match.property_title,
      `${price}${match.sub_city ? ` · ${match.sub_city}` : ''}`,
      '',
      `See the listing: ${base}/properties/${match.property_id}`,
      '',
      'You get this email because you saved this search on Addis Balebet.',
      `Turn alerts off or delete the search in your dashboard: ${base}/dashboard`,
    ].join('\n');

    const result = await sendEmail({
      to: match.user_email,
      subject: `New home matches "${match.search_name}"`,
      text,
    });
    if (result.ok) {
      markAlertEmailed(match.id);
      sent += 1;
    } else if (result.reason) {
      reasons.push(result.reason);
    }
  }

  return { matched: matches.length, sent, emailReady: emailConfigured(), reason: reasons[0] };
}

/**
 * Run the alerts for every listing that went live in the last 30 days.
 * The hourly timer and the cron route both use this.
 */
export async function runAllAlerts(days = 30) {
  const listings = recentlyAvailableProperties(days);
  let matched = 0;
  let sent = 0;
  let emailReady = false;
  let reason: string | undefined;

  for (const row of listings) {
    const result = await alertMatchingSearches(String(row.id));
    matched += result.matched;
    sent += result.sent;
    emailReady = result.emailReady;
    if (!reason && result.reason) reason = result.reason;
  }

  return { checked: listings.length, matched, sent, emailReady, reason };
}
