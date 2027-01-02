import { NextResponse } from 'next/server';
import { getSessionUser, isSuperAdmin } from '@/lib/auth';
import {
  tableRowCounts, databaseStats, countActiveSessions, jobStatusCounts, listJobs, listBackups,
  getQueryStats, revokeAllSessions, findUserByEmail, createStandardAdminAccount, listAdminAccounts,
} from '@/lib/db';
import { logActivity, logServer } from '@/lib/activity';
import { runHealthCheck } from '@/lib/ops/health';
import { opsCacheStats, clearOpsCache, CACHE_NAMESPACES, type CacheNamespace } from '@/lib/ops/cache';
import { retryJob, cancelJob } from '@/lib/ops/jobs';
import { createBackupFile } from '@/lib/ops/backup';
import { applyLogRetention } from '@/lib/ops/logs';
import { rateLimit } from '@/lib/ops/rate-limit';
import {
  getMaintenanceState, saveMaintenanceState, getFeatureFlags, saveFeatureFlags, getLogRetention,
  saveLogRetention, getBackupSchedule, saveBackupSchedule, cleanIpList, bumpSessionEpoch,
  FEATURE_FLAG_KEYS, type FeatureFlagKey, type FeatureFlags,
} from '@/lib/ops/settings';

export const dynamic = 'force-dynamic';

function text(value: unknown, max = 200): string {
  return String(value ?? '').trim().slice(0, max);
}

function audit(actor: any, action: string, summary: string, detail: string, level: 'info' | 'warn' | 'error' | 'critical' = 'info') {
  logActivity(actor, { action: `ops_${action}`, entity: 'ops', summary, detail: detail.slice(0, 1000) });
  if (level !== 'info') {
    logServer({ level, action: 'ops', summary, detail: detail.slice(0, 1000), actor });
  }
}

/** Full read-only snapshot for the Maintenance & Operations Center. */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || !isSuperAdmin(user)) return NextResponse.json({ error: 'Super Admin only.' }, { status: 403 });
  const limit = rateLimit(`ops-get:${user.id}`, 90, 60000);
  if (!limit.ok) {
    return NextResponse.json({ error: 'Too many requests. Try again shortly.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } });
  }

  const health = runHealthCheck();
  const backups = listBackups(25);
  return NextResponse.json({
    serverTime: new Date().toISOString(),
    health,
    maintenance: getMaintenanceState(),
    caches: opsCacheStats(),
    jobs: { counts: jobStatusCounts(), items: listJobs(60) },
    backups: {
      items: backups,
      latestAny: backups[0] || null,
      latestAutomatic: backups.find((b) => b.kind === 'automatic') || null,
    },
    backupSchedule: getBackupSchedule(),
    diagnostics: {
      tables: tableRowCounts(),
      db: databaseStats(),
      slow: getQueryStats(),
      activeSessions: countActiveSessions(15),
    },
    flags: getFeatureFlags(),
    retention: getLogRetention(),
    cacheNamespaces: CACHE_NAMESPACES,
    admins: listAdminAccounts(),
  });
}

/** Every maintenance action goes through this one audited endpoint. */
export async function POST(request: Request) {
  const user = await getSessionUser();
  if (!user || !isSuperAdmin(user)) return NextResponse.json({ error: 'Super Admin only.' }, { status: 403 });
  const limit = rateLimit(`ops-post:${user.id}`, 30, 60000);
  if (!limit.ok) {
    return NextResponse.json({ error: 'Too many actions. Wait a moment and try again.' }, { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Bad request body.' }, { status: 400 });
  }
  const action = text(body.action, 40);
  const reason = text(body.reason, 300);
  const confirm = body.confirm === true;
  const needReason = () => reason.length >= 5;

  try {
    switch (action) {
      case 'run_health_check': {
        const report = runHealthCheck();
        audit(user, 'health_check', 'Ran a manual health check', `Result: overall ${report.overall}`);
        return NextResponse.json({ ok: true, health: report });
      }

      case 'set_maintenance': {
        const enabled = body.enabled === true;
        if (!needReason()) return NextResponse.json({ error: 'Write a short reason (at least 5 characters).' }, { status: 400 });
        if (!confirm) return NextResponse.json({ error: 'Confirmation is required.' }, { status: 400 });
        const current = getMaintenanceState();
        const message = text(body.message, 500) || current.message;
        const until = text(body.until, 60) || null;
        const whitelist = cleanIpList(body.whitelist);
        const next = {
          enabled,
          message,
          until,
          whitelist,
          startedAt: enabled ? (current.enabled ? current.startedAt : new Date().toISOString()) : null,
          startedBy: enabled ? (current.enabled ? current.startedBy : `${user.full_name} (${user.email})`) : null,
        };
        saveMaintenanceState(next);
        audit(
          user, 'maintenance', enabled ? 'Turned Maintenance Mode on' : 'Turned Maintenance Mode off',
          `Result: Maintenance Mode is now ${enabled ? 'ON' : 'OFF'}${until ? `; estimated return ${until}` : ''}; whitelisted IPs: ${whitelist.length}. Reason: ${reason}`,
          enabled ? 'critical' : 'warn',
        );
        return NextResponse.json({ ok: true, maintenance: next });
      }

      case 'clear_cache': {
        const target = text(body.target, 20) as CacheNamespace | 'all';
        if (target !== 'all' && !CACHE_NAMESPACES.includes(target as CacheNamespace)) {
          return NextResponse.json({ error: 'Unknown cache group.' }, { status: 400 });
        }
        if (!needReason()) return NextResponse.json({ error: 'Write a short reason (at least 5 characters).' }, { status: 400 });
        if (!confirm) return NextResponse.json({ error: 'Confirmation is required.' }, { status: 400 });
        const removed = clearOpsCache(target);
        audit(user, 'clear_cache', `Cleared the ${target === 'all' ? 'all' : target} cache`, `Result: ${removed} entries removed. Reason: ${reason}`);
        return NextResponse.json({ ok: true, removed, caches: opsCacheStats() });
      }

      case 'retry_job': {
        const id = text(body.id, 80);
        if (!id) return NextResponse.json({ error: 'Job id is required.' }, { status: 400 });
        const result = await retryJob(id);
        audit(user, 'retry_job', `Tried a background job again (${id})`, `Result: ${result.ok ? 'completed' : `failed - ${result.error || 'unknown'}`}${reason ? `. Reason: ${reason}` : ''}`);
        if (!result.ok) return NextResponse.json({ error: result.error || 'Could not retry the job.' }, { status: 400 });
        return NextResponse.json({ ok: true });
      }

      case 'cancel_job': {
        const id = text(body.id, 80);
        if (!id) return NextResponse.json({ error: 'Job id is required.' }, { status: 400 });
        const result = cancelJob(id);
        audit(user, 'cancel_job', `Cancelled a background job (${id})`, `Result: ${result.ok ? 'cancelled' : `failed - ${result.error || 'unknown'}`}${reason ? `. Reason: ${reason}` : ''}`);
        if (!result.ok) return NextResponse.json({ error: result.error || 'Could not cancel the job.' }, { status: 400 });
        return NextResponse.json({ ok: true });
      }

      case 'trigger_backup': {
        const note = text(body.note, 200) || null;
        const result = createBackupFile({ kind: 'manual', note, createdBy: user.email });
        audit(user, 'backup', result.ok ? 'Started a manual database backup' : 'Tried a manual database backup (failed)', `Result: ${result.ok ? `completed (${result.backup?.size_bytes || 0} bytes, ${result.backup?.filename || 'backup file'})` : `failed - ${result.error || 'unknown'}`}${reason ? `. Reason: ${reason}` : ''}`, result.ok ? 'info' : 'error');
        if (!result.ok) return NextResponse.json({ error: result.error || 'Backup failed.' }, { status: 500 });
        return NextResponse.json({ ok: true, backup: result.backup });
      }

      case 'save_backup_schedule': {
        const hour = Number(body.hour);
        const minute = Number(body.minute);
        if (!Number.isInteger(hour) || hour < 0 || hour > 23) {
          return NextResponse.json({ error: 'Enter a backup hour between 0 and 23.' }, { status: 400 });
        }
        if (!Number.isInteger(minute) || minute < 0 || minute > 59) {
          return NextResponse.json({ error: 'Enter a backup minute between 0 and 59.' }, { status: 400 });
        }
        const enabled = body.enabled !== false;
        saveBackupSchedule({ enabled, hour, minute });
        const time = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
        audit(
          user, 'backup_schedule',
          enabled ? `Changed the automatic backup time to ${time} (Addis Ababa time)` : 'Turned off automatic daily backups',
          `Result: automatic backup ${enabled ? `runs every day at ${time} Addis Ababa time` : 'is OFF'}${reason ? `. Reason: ${reason}` : ''}`,
        );
        return NextResponse.json({ ok: true, backupSchedule: getBackupSchedule() });
      }

      case 'save_log_retention': {
        const days = Number(body.days);
        if (!Number.isFinite(days) || days < 1 || days > 3650) {
          return NextResponse.json({ error: 'Enter a number of days between 1 and 3650.' }, { status: 400 });
        }
        const archiveBeforeDelete = body.archiveBeforeDelete !== false;
        saveLogRetention({ days: Math.round(days), archiveBeforeDelete });
        audit(user, 'log_retention', 'Changed log retention settings', `Result: keep logs for ${Math.round(days)} days; archive before delete: ${archiveBeforeDelete ? 'yes' : 'no'}${reason ? `. Reason: ${reason}` : ''}`);
        return NextResponse.json({ ok: true, retention: getLogRetention() });
      }

      case 'apply_log_retention': {
        const result = applyLogRetention();
        audit(user, 'log_retention', 'Applied log retention now', `Result: ${result.deleted} old log entries removed; archive file: ${result.archiveFile || 'none'}${reason ? `. Reason: ${reason}` : ''}`);
        return NextResponse.json({ ok: true, result });
      }

      case 'set_feature_flag': {
        const flag = text(body.flag, 40) as FeatureFlagKey;
        if (!FEATURE_FLAG_KEYS.includes(flag)) return NextResponse.json({ error: 'Unknown feature flag.' }, { status: 400 });
        if (!needReason()) return NextResponse.json({ error: 'Write a short reason (at least 5 characters).' }, { status: 400 });
        if (!confirm) return NextResponse.json({ error: 'Confirmation is required.' }, { status: 400 });
        const enabled = body.enabled === true;
        const flags: FeatureFlags = { ...getFeatureFlags(), [flag]: enabled };
        saveFeatureFlags(flags);
        audit(user, 'feature_flag', `Turned feature "${flag}" ${enabled ? 'on' : 'off'}`, `Result: ${flag} is now ${enabled ? 'ON' : 'OFF'}. Reason: ${reason}`, 'warn');
        return NextResponse.json({ ok: true, flags });
      }

      case 'force_logout_all': {
        if (!needReason()) return NextResponse.json({ error: 'Write a short reason (at least 5 characters).' }, { status: 400 });
        if (!confirm || text(body.confirmText, 40).toUpperCase() !== 'LOGOUT ALL') {
          return NextResponse.json({ error: 'Type LOGOUT ALL and tick the confirmation box to continue.' }, { status: 400 });
        }
        const revoked = revokeAllSessions();
        bumpSessionEpoch();
        audit(user, 'force_logout', 'Forced logout of all users', `Result: ${revoked} session(s) ended; all login cookies are now invalid. Reason: ${reason}`, 'critical');
        return NextResponse.json({ ok: true, revoked, loggedOut: true });
      }

      case 'create_admin': {
        const fullName = text(body.fullName, 120);
        const email = text(body.email, 254).toLowerCase();
        const password = String(body.password ?? '').slice(0, 200);
        if (fullName.length < 2) return NextResponse.json({ error: 'Write the full name of the new admin (at least 2 characters).' }, { status: 400 });
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
        if (password.length < 8) return NextResponse.json({ error: 'The password must have at least 8 characters.' }, { status: 400 });
        if (findUserByEmail(email)) return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 400 });
        const created = createStandardAdminAccount({ email, full_name: fullName, password });
        if (!created) return NextResponse.json({ error: 'Could not create the admin account.' }, { status: 500 });
        audit(user, 'create_admin', `Created standard admin account "${fullName}"`, `Result: standard admin (not Super Admin); email: ${email}${reason ? `. Reason: ${reason}` : ''}`, 'warn');
        return NextResponse.json({ ok: true, admin: { id: created.id, full_name: created.full_name, email: created.email, role: 'admin', is_super_admin: 0 } });
      }

      default:
        return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The action failed.';
    logServer({ level: 'error', action: 'ops', summary: `Operations action "${action}" failed`, detail: message.slice(0, 300), actor: user });
    return NextResponse.json({ error: message.slice(0, 200) }, { status: 500 });
  }
}

