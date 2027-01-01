import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import {
  setPropertyStatus, setAdStatus, getProperty, getAd, adHasCompletedPayment, adminOverview, deleteProperty,
  findUserById, findUserByEmail, setRsStatus, deleteRsAccount, createNotification, deleteUserAccount,
  updateUserEmail, isEmailDomainBanned, getDomainBan, createDomainBan, deleteDomainBan, revokeSessionsForDomain,
  listAdminAccounts, getEmailDomain,
} from '@/lib/db';
import { AD_SHOWN_DAYS, adSlotLabel } from '@/lib/utils/ads';
import { alertMatchingSearches } from '@/lib/alerts';
import { notifyUser } from '@/lib/notify';
import { sendEmail } from '@/lib/email';
import { logActivity, logServer } from '@/lib/activity';

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });
  logActivity(user, { action: 'read', entity: 'admin_panel', summary: 'Viewed the admin data' });
  return NextResponse.json(adminOverview());
}

/** Accept "example.com", "@example.com" or "name@example.com" and return the domain. */
function normalizeEmailDomain(value: unknown): string {
  let text = String(value ?? '').trim().toLowerCase();
  const at = text.lastIndexOf('@');
  if (at >= 0) text = text.slice(at + 1);
  return text.replace(/^\.+|\.+$/g, '');
}

const DOMAIN_PATTERN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

function targetDomainIsAdmin(domain: string) {
  return listAdminAccounts().some((admin) => getEmailDomain(String(admin.email)) === domain);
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
    const reason = String(body.reason || '').trim();
    // A rejected owner must be told why, so the reason is required.
    if (!approved && reason.length < 5) {
      return NextResponse.json(
        { error: 'Write a reason for the rejection (at least 5 characters). The owner gets it by email and in the dashboard.' },
        { status: 400 },
      );
    }
    setPropertyStatus(id, approved ? 'available' : 'rejected', approved ? null : reason);
    logActivity(user, {
      action: 'update',
      entity: 'property',
      entityId: id,
      summary: `${approved ? 'Approved' : 'Rejected'} the listing "${property.title}"`,
      detail: approved
        ? `Status changed from ${property.status} to available.`
        : `Status changed from ${property.status} to rejected. Reason: ${reason}`,
    });

    // Tell the owner what happened. A rejection carries the admin's reason.
    if (property.owner_id) {
      void notifyUser(String(property.owner_id), {
        kind: 'listing_status',
        subject: approved ? `Your listing is live: ${property.title}` : `Your listing was not approved: ${property.title}`,
        text: approved
          ? `"${property.title}" is now visible to buyers on Addis Balebet.`
          : `"${property.title}" was not approved.\n\nReason: ${reason}\n\nPlease review and resubmit.`,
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
    const property = getProperty(id);
    deleteProperty(id);
    logActivity(user, {
      action: 'delete',
      entity: 'property',
      entityId: id,
      summary: `Deleted the listing "${property?.title || id}"`,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'approve_rs' || action === 'reject_rs') {
    const target = findUserById(id);
    if (!target || target.role !== 'rs') {
      return NextResponse.json({ error: 'RS account not found.' }, { status: 404 });
    }
    const approved = action === 'approve_rs';
    const company = target.agency || target.full_name;
    const reason = String(body.reason || '').trim();
    // A rejected company must be told why, so the reason is required.
    if (!approved && reason.length < 5) {
      return NextResponse.json(
        { error: 'Write a reason for the rejection (at least 5 characters). The company gets it by email and in its dashboard.' },
        { status: 400 },
      );
    }
    setRsStatus(id, approved ? 'approved' : 'rejected', approved ? null : reason);
    logActivity(user, {
      action: 'update',
      entity: 'rs_account',
      entityId: id,
      summary: `${approved ? 'Approved' : 'Rejected'} the RS account "${company}"`,
      detail: approved ? null : `Reason: ${reason}`,
    });
    void notifyUser(id, {
      kind: 'rs_status',
      subject: approved ? 'Your Real Estate (RS) account is approved' : 'Your Real Estate (RS) account was not approved',
      text: approved
        ? `An admin approved ${company}. You can now add listings and book ads on Addis Balebet.`
        : `An admin did not approve ${company}.\n\nReason: ${reason}\n\nContact support@addisbalebet.com if you have questions.`,
    }).catch(() => {});
    return NextResponse.json({ ok: true });
  }

  if (action === 'email_rs') {
    const target = findUserById(id);
    if (!target || target.role !== 'rs') {
      return NextResponse.json({ error: 'RS account not found.' }, { status: 404 });
    }
    const message = String(body.message || '').trim();
    if (message.length < 10) {
      return NextResponse.json({ error: 'Write a message for the company first (at least 10 characters).' }, { status: 400 });
    }
    const company = target.agency || target.full_name;
    const subject = 'More details needed for your Real Estate (RS) account - Addis Balebet';
    const text = [
      `Hello ${company},`,
      '',
      message,
      '',
      'Please reply to this email with the details or documents we asked for.',
      '',
      'Addis Balebet team',
    ].join('\n');
    const sent = await sendEmail({ to: String(target.email), subject, text });
    if (!sent.ok) {
      logServer({
        level: 'warn',
        action: 'email',
        summary: `Could not send a follow-up email to the RS account "${company}"`,
        detail: sent.reason || null,
        actor: user,
      });
      logActivity(user, {
        action: 'email',
        entity: 'rs_account',
        entityId: id,
        summary: `Tried to email the RS account "${company}" for more details (not sent)`,
        detail: sent.reason || null,
      });
      return NextResponse.json({ error: `The email was not sent: ${sent.reason || 'unknown reason'}` }, { status: 502 });
    }
    createNotification({ userId: id, kind: 'rs_status', subject, body: message });
    logActivity(user, {
      action: 'email',
      entity: 'rs_account',
      entityId: id,
      summary: `Emailed the RS account "${company}" for more details or documents`,
      detail: message,
    });
    logServer({ level: 'info', action: 'email', summary: `Sent a follow-up email to the RS account "${company}"`, actor: user });
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete_rs') {
    const target = findUserById(id);
    if (!target || target.role !== 'rs') {
      return NextResponse.json({ error: 'RS account not found.' }, { status: 404 });
    }
    const company = target.agency || target.full_name;
    const reason = String(body.reason || '').trim();
    // An approved company has live data and a history: deleting it needs a reason and a second confirmation.
    if (target.rs_status === 'approved') {
      if (reason.length < 5) {
        return NextResponse.json(
          { error: 'Enter a reason for deleting this approved RS account (at least 5 characters).' },
          { status: 400 },
        );
      }
      if (body.confirm !== true) {
        return NextResponse.json(
          { error: 'Deleting an approved RS account needs a second confirmation.' },
          { status: 400 },
        );
      }
    }
    deleteRsAccount(id);
    logActivity(user, {
      action: 'delete',
      entity: 'rs_account',
      entityId: id,
      summary: `Deleted the RS account "${company}"`,
      detail: reason ? `Reason: ${reason}` : null,
    });
    return NextResponse.json({ ok: true });
  }

  if (action === 'delete_user') {
    const target = findUserById(id);
    if (!target) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    if (target.role === 'admin') {
      return NextResponse.json({ error: 'Admin accounts are managed from the Operations Center.' }, { status: 403 });
    }
    const reason = String(body.reason || '').trim();
    if (reason.length < 5) return NextResponse.json({ error: 'Enter a reason for deleting this account (at least 5 characters).' }, { status: 400 });
    if (body.confirm !== true) return NextResponse.json({ error: 'Deleting this account needs a confirmation.' }, { status: 400 });
    deleteUserAccount(id);
    logActivity(user, {
      action: 'delete',
      entity: 'user',
      entityId: id,
      summary: `Deleted the ${target.role} account "${target.full_name}" (${target.email})`,
      detail: `Reason: ${reason}`,
    });
    logServer({ level: 'warn', action: 'user_delete', summary: `Deleted the ${target.role} account "${target.full_name}" (${target.email})`, detail: `Reason: ${reason}`, actor: user });
    return NextResponse.json({ ok: true });
  }

  if (action === 'update_user_email') {
    const target = findUserById(id);
    if (!target) return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    if (target.role === 'admin') {
      return NextResponse.json({ error: 'Admin accounts are managed from the Operations Center.' }, { status: 403 });
    }
    const newEmail = String(body.email || '').trim().toLowerCase();
    if (newEmail.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }
    const reason = String(body.reason || '').trim();
    if (reason.length < 5) return NextResponse.json({ error: 'Enter a reason for correcting this email (at least 5 characters).' }, { status: 400 });
    if (body.confirm !== true) return NextResponse.json({ error: 'Changing this email needs a confirmation.' }, { status: 400 });
    if (newEmail === String(target.email || '').toLowerCase()) {
      return NextResponse.json({ error: 'That is the same email. Enter the corrected email.' }, { status: 400 });
    }
    if (findUserByEmail(newEmail)) return NextResponse.json({ error: 'Another account already uses this email.' }, { status: 409 });
    if (isEmailDomainBanned(newEmail)) return NextResponse.json({ error: 'This email domain is banned. Remove the ban first or use another email.' }, { status: 400 });
    try {
      updateUserEmail(id, newEmail);
    } catch {
      return NextResponse.json({ error: 'Could not change this email. It may already be in use.' }, { status: 409 });
    }
    logActivity(user, {
      action: 'update',
      entity: 'user',
      entityId: id,
      summary: `Corrected the email for ${target.full_name}: ${target.email} to ${newEmail}`,
      detail: `The account must verify the new email before login. Reason: ${reason}`,
    });
    logServer({ level: 'warn', action: 'user_email', summary: `Corrected the email for ${target.full_name} (${target.email} to ${newEmail})`, detail: `Reason: ${reason}`, actor: user });
    return NextResponse.json({ ok: true, email: newEmail, needs_verification: true });
  }

  if (action === 'ban_email_domain') {
    const domain = normalizeEmailDomain(body.domain);
    const reason = String(body.reason || '').trim();
    if (!domain || domain.length > 180 || !DOMAIN_PATTERN.test(domain)) {
      return NextResponse.json({ error: 'Enter a valid email domain, for example example.com.' }, { status: 400 });
    }
    if (reason.length < 5) return NextResponse.json({ error: 'Enter a reason for banning this domain (at least 5 characters).' }, { status: 400 });
    if (body.confirm !== true) return NextResponse.json({ error: 'Banning this domain needs a confirmation.' }, { status: 400 });
    if (targetDomainIsAdmin(domain)) {
      return NextResponse.json({ error: 'This domain belongs to an admin account. It cannot be banned.' }, { status: 400 });
    }
    if (getDomainBan(domain)) return NextResponse.json({ error: 'This domain is already banned.' }, { status: 400 });
    const ban = createDomainBan({ domain, reason, createdBy: user.id, createdByName: `${user.full_name} (${user.email})` });
    const ended = revokeSessionsForDomain(domain);
    logActivity(user, {
      action: 'ban',
      entity: 'email_domain',
      entityId: ban?.id || null,
      summary: `Banned email domain "${domain}"`,
      detail: `Result: ${ended.users} account(s) affected; ${ended.sessions} active session(s) ended. Reason: ${reason}`,
    });
    logServer({ level: 'warn', action: 'domain_ban', summary: `Banned email domain "${domain}"`, detail: `Result: ${ended.users} account(s) affected; ${ended.sessions} active session(s) ended. Reason: ${reason}`, actor: user });
    return NextResponse.json({ ok: true, domain, ban });
  }

  if (action === 'unban_email_domain') {
    const reason = String(body.reason || '').trim();
    if (reason.length < 5) return NextResponse.json({ error: 'Enter a reason for removing this ban (at least 5 characters).' }, { status: 400 });
    if (body.confirm !== true) return NextResponse.json({ error: 'Removing this ban needs a confirmation.' }, { status: 400 });
    const removed = deleteDomainBan(id);
    if (!removed) return NextResponse.json({ error: 'Domain ban not found.' }, { status: 404 });
    logActivity(user, {
      action: 'delete',
      entity: 'email_domain',
      entityId: removed.id,
      summary: `Removed the ban on email domain "${removed.domain}"`,
      detail: `Reason: ${reason}`,
    });
    logServer({ level: 'warn', action: 'domain_unban', summary: `Removed the ban on email domain "${removed.domain}"`, detail: `Reason: ${reason}`, actor: user });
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
    if (ad) {
      logActivity(user, {
        action: 'update',
        entity: 'ad',
        entityId: id,
        summary: `${approved ? 'Approved' : 'Rejected'} the ad "${ad.title}" by ${ad.advertiser}`,
      });
    }
    // Tell the RS account that booked the ad.
    if (ad?.user_id) {
      void notifyUser(String(ad.user_id), {
        kind: 'ad_status',
        subject: approved ? `Your ad is live: ${ad.title}` : `Your ad was not approved: ${ad.title}`,
        text: approved
          ? `"${ad.title}" is now showing in the ${adSlotLabel(String(ad.slot))} spot for ${AD_SHOWN_DAYS} shown days.`
          : `"${ad.title}" was not approved. Contact support@addisbalebet.com if you have questions.`,
      }).catch(() => {});
    }
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
