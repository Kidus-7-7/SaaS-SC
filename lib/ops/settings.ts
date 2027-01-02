import { getAppSetting, setAppSetting } from '@/lib/db';

/** Server-side settings for maintenance mode, feature flags and log retention. */

export type MaintenanceState = {
  enabled: boolean;
  message: string;
  until: string | null;
  whitelist: string[];
  startedAt: string | null;
  startedBy: string | null;
};

export type FeatureFlagKey = 'rs_signup' | 'ad_submissions' | 'listing_uploads' | 'outgoing_emails';
export type FeatureFlags = Record<FeatureFlagKey, boolean>;

export type LogRetention = {
  days: number;
  archiveBeforeDelete: boolean;
};

/** Daily automatic database backup time, in Addis Ababa time (UTC+3). */
export type BackupSchedule = {
  enabled: boolean;
  hour: number;
  minute: number;
};

export const FEATURE_FLAG_KEYS: FeatureFlagKey[] = ['rs_signup', 'ad_submissions', 'listing_uploads', 'outgoing_emails'];

const DEFAULT_MAINTENANCE: MaintenanceState = {
  enabled: false,
  message: 'We are making some improvements. The site will be back soon. Thank you for your patience.',
  until: null,
  whitelist: [],
  startedAt: null,
  startedBy: null,
};

const DEFAULT_FLAGS: FeatureFlags = {
  rs_signup: true,
  ad_submissions: true,
  listing_uploads: true,
  outgoing_emails: true,
};

const DEFAULT_RETENTION: LogRetention = { days: 180, archiveBeforeDelete: true };
const DEFAULT_BACKUP_SCHEDULE: BackupSchedule = { enabled: true, hour: 3, minute: 0 };

function readJson<T>(key: string): Partial<T> | null {
  const raw = getAppSetting(key);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<T>) : null;
  } catch {
    return null;
  }
}

const IPV4 = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const IPV6 = /^[0-9a-fA-F:]{2,45}$/;

/** Keep only well-formed IP addresses from a comma or newline separated list. */
export function cleanIpList(input: unknown): string[] {
  const parts = Array.isArray(input) ? input.map(String) : String(input ?? '').split(/[\s,;]+/);
  const out: string[] = [];
  for (const raw of parts) {
    const ip = raw.trim().replace(/^::ffff:/i, '');
    if (!ip || ip.length > 45) continue;
    if (IPV4.test(ip)) {
      const ok = ip.split('.').every((n) => Number(n) >= 0 && Number(n) <= 255);
      if (ok && !out.includes(ip)) out.push(ip);
    } else if (IPV6.test(ip) && ip.split('::').length <= 2 && !out.includes(ip)) {
      out.push(ip);
    }
  }
  return out.slice(0, 50);
}

export function getMaintenanceState(): MaintenanceState {
  const saved = readJson<MaintenanceState>('maintenance');
  if (!saved) return { ...DEFAULT_MAINTENANCE };
  return {
    enabled: saved.enabled === true,
    message: String(saved.message || DEFAULT_MAINTENANCE.message).slice(0, 500),
    until: saved.until ? String(saved.until).slice(0, 60) : null,
    whitelist: cleanIpList(saved.whitelist),
    startedAt: saved.startedAt ? String(saved.startedAt).slice(0, 40) : null,
    startedBy: saved.startedBy ? String(saved.startedBy).slice(0, 120) : null,
  };
}

export function saveMaintenanceState(state: MaintenanceState) {
  setAppSetting('maintenance', JSON.stringify({
    enabled: state.enabled === true,
    message: String(state.message || DEFAULT_MAINTENANCE.message).slice(0, 500),
    until: state.until || null,
    whitelist: cleanIpList(state.whitelist),
    startedAt: state.startedAt || null,
    startedBy: state.startedBy || null,
  }));
}

export function getFeatureFlags(): FeatureFlags {
  const saved = readJson<FeatureFlags>('feature_flags');
  const flags = { ...DEFAULT_FLAGS };
  if (saved) {
    for (const key of FEATURE_FLAG_KEYS) {
      if (typeof saved[key] === 'boolean') flags[key] = Boolean(saved[key]);
    }
  }
  return flags;
}

export function saveFeatureFlags(flags: FeatureFlags) {
  const safe: FeatureFlags = { ...DEFAULT_FLAGS };
  for (const key of FEATURE_FLAG_KEYS) safe[key] = flags[key] !== false;
  setAppSetting('feature_flags', JSON.stringify(safe));
}

export function flagEnabled(key: FeatureFlagKey): boolean {
  return getFeatureFlags()[key] !== false;
}

export function getLogRetention(): LogRetention {
  const saved = readJson<LogRetention>('log_retention');
  const days = Number(saved?.days);
  return {
    days: Number.isFinite(days) ? Math.min(Math.max(Math.round(days), 1), 3650) : DEFAULT_RETENTION.days,
    archiveBeforeDelete: saved?.archiveBeforeDelete !== false,
  };
}

export function saveLogRetention(input: LogRetention) {
  const days = Number(input.days);
  setAppSetting('log_retention', JSON.stringify({
    days: Number.isFinite(days) ? Math.min(Math.max(Math.round(days), 1), 3650) : DEFAULT_RETENTION.days,
    archiveBeforeDelete: input.archiveBeforeDelete !== false,
  }));
}

export function getBackupSchedule(): BackupSchedule {
  const saved = readJson<BackupSchedule>('backup_schedule');
  if (!saved) return { ...DEFAULT_BACKUP_SCHEDULE };
  const hour = Number(saved.hour);
  const minute = Number(saved.minute);
  return {
    enabled: saved.enabled !== false,
    hour: Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : DEFAULT_BACKUP_SCHEDULE.hour,
    minute: Number.isInteger(minute) && minute >= 0 && minute <= 59 ? minute : DEFAULT_BACKUP_SCHEDULE.minute,
  };
}

export function saveBackupSchedule(input: BackupSchedule) {
  const hour = Number(input.hour);
  const minute = Number(input.minute);
  if (!Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
    throw new Error('Enter a backup time between 00:00 and 23:59.');
  }
  setAppSetting('backup_schedule', JSON.stringify({ enabled: input.enabled !== false, hour, minute }));
}

export function sessionEpochValue(): number {
  const n = Number(getAppSetting('session_epoch') || '0');
  return Number.isFinite(n) ? n : 0;
}

export function bumpSessionEpoch() {
  setAppSetting('session_epoch', String(sessionEpochValue() + 1));
}

/** The visitor's address as the proxy in front of the site reports it. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for') || '';
  const first = forwarded.split(',')[0]?.trim() || headers.get('x-real-ip') || '';
  return first.replace(/^::ffff:/i, '').slice(0, 60);
}

export function isWhitelistedIp(ip: string, whitelist: string[]): boolean {
  const clean = String(ip || '').replace(/^::ffff:/i, '').trim();
  return Boolean(clean) && whitelist.includes(clean);
}

/**
 * True when Maintenance Mode is on and this visitor must see the maintenance
 * screen. Admins and whitelisted IPs keep testing.
 */
export function maintenanceBlocks(role: string | null | undefined, ip: string): boolean {
  const state = getMaintenanceState();
  if (!state.enabled) return false;
  if (role === 'admin') return false;
  if (isWhitelistedIp(ip, state.whitelist)) return false;
  return true;
}

/** The message to show when this request must be stopped by Maintenance Mode, or null to let it pass. */
export function maintenanceForRequest(request: Request, role?: string | null): string | null {
  const state = getMaintenanceState();
  if (!state.enabled || role === 'admin') return null;
  if (isWhitelistedIp(clientIp(request.headers), state.whitelist)) return null;
  return state.message || 'The site is under maintenance. Please try again soon.';
}
