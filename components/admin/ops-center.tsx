'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Dictionary } from '@/lib/i18n';

type OpsText = Dictionary['admin']['ops'];

type HealthStatus = 'healthy' | 'degraded' | 'down';

type HealthService = { key: string; label: string; status: HealthStatus; summary: string; detail: string };
type HealthReport = {
  overall: HealthStatus;
  services: HealthService[];
  resources: {
    uptimeSeconds: number; cpuCores: number; load1: number; cpuPercent: number;
    memoryTotalBytes: number; memoryUsedBytes: number; memoryUsedPercent: number;
    processRssBytes: number; heapUsedBytes: number; diskTotalBytes: number; diskFreeBytes: number;
    diskUsedPercent: number; activeSessions: number; dbConnections: number; nodeVersion: string; environment: string;
  };
  checkedAt: string;
};
type Maintenance = { enabled: boolean; message: string; until: string | null; whitelist: string[]; startedAt: string | null; startedBy: string | null };
type CacheStat = { namespace: string; entries: number; hits: number; misses: number; cleared: number };
type Job = { id: string; kind: string; title: string; status: string; attempts: number; error: string | null; result: string | null; created_at: string; finished_at: string | null };
type Backup = { id: string; filename: string; size_bytes: number; status: string; kind: string; note: string | null; created_by: string | null; created_at: string };
type Overview = {
  serverTime: string;
  health: HealthReport;
  maintenance: Maintenance;
  caches: CacheStat[];
  jobs: { counts: Record<string, number>; items: Job[] };
  backups: { items: Backup[]; latestAny: Backup | null; latestAutomatic: Backup | null };
  backupSchedule: { enabled: boolean; hour: number; minute: number };
  diagnostics: {
    tables: { table: string; rows: number }[];
    db: { dbBytes: number; walBytes: number; pageCount: number; pageSize: number; freelistPages: number; journalMode: string; connections: number; driver: string };
    slow: { total: number; slow: number; maxMs: number; samples: { sql: string; ms: number; at: string }[] };
    activeSessions: number;
  };
  flags: Record<string, boolean>;
  retention: { days: number; archiveBeforeDelete: boolean };
  admins: AdminAccount[];
};
type LogRow = { id: string; kind: string; level: string; action: string; actor_name: string | null; actor_role: string | null; entity: string | null; summary: string; detail: string | null; created_at: string };
type AdminAccount = { id: string; full_name: string; email: string; is_super_admin: number | null; created_at: string };
type LogFilters = { kind: string; level: string; from: string; to: string; actor: string; module: string; q: string };

type ConfirmState = {
  action: string;
  payload: Record<string, unknown>;
  title: string;
  detail: string;
  phrase?: string;
};

const LEVEL_STYLE: Record<string, string> = {
  info: 'border-gray-200 bg-gray-50 text-gray-700',
  warn: 'border-amber-200 bg-amber-50 text-amber-800',
  error: 'border-red-200 bg-red-50 text-red-700',
  critical: 'border-red-300 bg-red-100 text-red-800',
};

const STATUS_STYLE: Record<string, string> = {
  healthy: 'border-green-200 bg-green-50 text-green-700',
  degraded: 'border-amber-200 bg-amber-50 text-amber-800',
  down: 'border-red-200 bg-red-50 text-red-700',
};

const JOB_STYLE: Record<string, string> = {
  completed: 'border-green-200 bg-green-50 text-green-700',
  failed: 'border-red-200 bg-red-50 text-red-700',
  pending: 'border-amber-200 bg-amber-50 text-amber-800',
  cancelled: 'border-gray-200 bg-gray-50 text-gray-600',
};

function fmtBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let n = bytes; let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i += 1; }
  return `${n >= 10 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

function fmtUptime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const d = Math.floor(s / 86400); const h = Math.floor((s % 86400) / 3600); const m = Math.floor((s % 3600) / 60);
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${s % 60}s`;
}

function fmtTime(value: string | null | undefined): string {
  if (!value) return '—';
  const iso = value.includes('T') ? value : `${value.replace(' ', 'T')}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
}

function Badge({ status, label }: { status: string; label: string }) {
  const style = STATUS_STYLE[status] || 'border-gray-200 bg-gray-50 text-gray-700';
  return <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${style}`}>{label}</span>;
}

export function OpsCenter({ t }: { t: OpsText }) {
  const [data, setData] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [reason, setReason] = useState('');
  const [ack, setAck] = useState(false);
  const [phrase, setPhrase] = useState('');
  const [jobFilter, setJobFilter] = useState<'all' | 'failed'>('all');
  const [backupNote, setBackupNote] = useState('');
  const [backupEnabled, setBackupEnabled] = useState(true);
  const [backupTime, setBackupTime] = useState('03:00');
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [maintMessage, setMaintMessage] = useState('');
  const [maintUntil, setMaintUntil] = useState('');
  const [maintWhitelist, setMaintWhitelist] = useState('');
  const [retentionDays, setRetentionDays] = useState('180');
  const [retentionArchive, setRetentionArchive] = useState(true);
  const [logFilters, setLogFilters] = useState<LogFilters>({ kind: 'all', level: '', from: '', to: '', actor: '', module: '', q: '' });
  const [appliedFilters, setAppliedFilters] = useState<LogFilters>({ kind: 'all', level: '', from: '', to: '', actor: '', module: '', q: '' });
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [logsError, setLogsError] = useState('');
  const formInit = useRef(false);
  const retentionInit = useRef(false);
  const backupInit = useRef(false);

  const loadOverview = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/ops', { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || t.loadError);
      setData(body as Overview);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    void loadOverview();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') void loadOverview();
    }, 30000);
    return () => clearInterval(timer);
  }, [loadOverview]);

  useEffect(() => {
    if (data && !formInit.current) {
      formInit.current = true;
      setMaintMessage(data.maintenance.message || '');
      setMaintUntil(data.maintenance.until || '');
      setMaintWhitelist((data.maintenance.whitelist || []).join('\n'));
    }
  }, [data]);

  useEffect(() => {
    if (data && !retentionInit.current) {
      retentionInit.current = true;
      setRetentionDays(String(data.retention.days));
      setRetentionArchive(data.retention.archiveBeforeDelete);
    }
  }, [data]);

  useEffect(() => {
    if (data && !backupInit.current && data.backupSchedule) {
      backupInit.current = true;
      setBackupEnabled(data.backupSchedule.enabled !== false);
      setBackupTime(`${String(data.backupSchedule.hour).padStart(2, '0')}:${String(data.backupSchedule.minute).padStart(2, '0')}`);
    }
  }, [data]);

  const buildLogQuery = (filters: LogFilters) => {
    const p = new URLSearchParams();
    p.set('kind', filters.kind || 'all');
    for (const key of ['level', 'from', 'to', 'actor', 'module', 'q'] as const) {
      if (filters[key].trim()) p.set(key, filters[key].trim());
    }
    return p;
  };

  const loadLogs = useCallback(async (filters: LogFilters) => {
    setLogsLoading(true); setLogsError('');
    try {
      const p = buildLogQuery(filters);
      p.set('limit', '100');
      const res = await fetch(`/api/admin/logs?${p.toString()}`, { cache: 'no-store' });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || t.loadError);
      setLogs(Array.isArray(body.logs) ? body.logs : []);
    } catch (err) {
      setLogsError(err instanceof Error ? err.message : t.loadError);
    } finally {
      setLogsLoading(false);
    }
  }, [t.loadError]);

  useEffect(() => {
    void loadLogs({ kind: 'all', level: '', from: '', to: '', actor: '', module: '', q: '' });
  }, [loadLogs]);

  const runAction = async (action: string, payload: Record<string, unknown>, opts?: { reason?: string; confirm?: boolean; confirmText?: string; note?: string; successText?: string }): Promise<boolean> => {
    setBusy(true); setNotice(null);
    try {
      const res = await fetch('/api/admin/ops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...payload, reason: opts?.reason || '', confirm: opts?.confirm === true, confirmText: opts?.confirmText || '' }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setNotice({ ok: false, text: body.error || t.actionFailed });
        return false;
      }
      if (body.loggedOut) {
        setNotice({ ok: true, text: t.logoutNotice });
        setConfirmState(null);
        window.setTimeout(() => { window.location.href = '/login'; }, 900);
        return true;
      }
      setNotice({ ok: true, text: opts?.successText || t.actionDone });
      setConfirmState(null);
      await loadOverview();
      return true;
    } catch (err) {
      setNotice({ ok: false, text: err instanceof Error ? err.message : t.unknownError });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const openConfirm = (action: string, payload: Record<string, unknown>, title: string, detail: string, phraseText?: string) => {
    setReason(''); setAck(false); setPhrase(''); setNotice(null);
    setConfirmState({ action, payload, title, detail, phrase: phraseText });
  };

  const submitConfirm = async () => {
    if (!confirmState) return;
    await runAction(confirmState.action, confirmState.payload, {
      reason, confirm: true, confirmText: confirmState.phrase ? phrase : undefined,
    });
  };

  const exportBase = useMemo(() => buildLogQuery(appliedFilters).toString(), [appliedFilters]);
  const failedJobs = (data?.jobs.items || []).filter((j) => (jobFilter === 'failed' ? j.status === 'failed' : true));

  const flagLabel = (key: string) => {
    if (key === 'rs_signup') return t.flag_rs_signup;
    if (key === 'ad_submissions') return t.flag_ad_submissions;
    if (key === 'listing_uploads') return t.flag_listing_uploads;
    return t.flag_outgoing_emails;
  };
  const jobStatusLabel = (status: string) => {
    if (status === 'pending') return t.jobStatus_pending;
    if (status === 'completed') return t.jobStatus_completed;
    if (status === 'failed') return t.jobStatus_failed;
    if (status === 'cancelled') return t.jobStatus_cancelled;
    return status;
  };
  const jobKindLabel = (kind: string) => {
    if (kind === 'email') return t.jobKind_email;
    if (kind === 'ad_schedule') return t.jobKind_ad_schedule;
    if (kind === 'media') return t.jobKind_media;
    return kind;
  };
  const overallLabel = (status: HealthStatus) => (status === 'healthy' ? t.overallHealthy : status === 'degraded' ? t.overallDegraded : t.overallDown);
  const cacheLabel = (namespace: string) => (namespace === 'app' ? t.cacheName_app : namespace === 'query' ? t.cacheName_query : t.cacheName_template);
  const confirmReady = Boolean(confirmState) && reason.trim().length >= 5 && ack && (!confirmState?.phrase || phrase.trim().toUpperCase() === confirmState.phrase);

  return (
    <section className="rounded-lg border-2 border-amber-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-amber-50/60 px-4 py-3">
        <div>
          <h2 className="flex flex-wrap items-center gap-2 text-xl font-bold">
            {t.centerTitle}
            <span className="rounded-full border border-amber-300 bg-white px-2 py-0.5 text-xs font-medium text-amber-800">{t.superAdminBadge}</span>
          </h2>
          <p className="mt-0.5 text-sm text-gray-700">{t.intro}</p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading || busy}
          className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
        >
          {loading ? t.loading : t.refresh}
        </button>
      </div>

      <div className="space-y-6 p-4">
        {notice && (
          <div className={`rounded-md border px-3 py-2 text-sm ${notice.ok ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-700'}`}>
            {notice.text}
          </div>
        )}
        {error && (
          <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {t.error}: {error}
          </div>
        )}
        {loading && !data && <p className="text-sm text-gray-600">{t.loading}</p>}

        {data && (
          <>
            {/* 1. Health */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">{t.sectionHealth}</h3>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge status={data.health.overall} label={overallLabel(data.health.overall)} />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction('run_health_check', {})}
                    className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                  >
                    {t.runHealthCheck}
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                {data.health.services.map((s) => (
                  <div key={s.key} className="rounded-md border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{s.label}</span>
                      <Badge status={s.status} label={overallLabel(s.status)} />
                    </div>
                    <p className="mt-1 text-sm text-gray-800">{s.summary}</p>
                    <p className="mt-0.5 break-words text-xs text-gray-600">{s.detail}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
                {[
                  [t.uptime, fmtUptime(data.health.resources.uptimeSeconds)],
                  [t.cpu, `${data.health.resources.cpuPercent}% (${data.health.resources.load1} / ${data.health.resources.cpuCores} cores)`],
                  [t.memory, `${data.health.resources.memoryUsedPercent}% · ${fmtBytes(data.health.resources.processRssBytes)}`],
                  [t.disk, `${data.health.resources.diskUsedPercent}% · ${fmtBytes(data.health.resources.diskFreeBytes)} ${t.free}`],
                  [t.activeSessions, String(data.health.resources.activeSessions)],
                  [t.dbConnections, String(data.health.resources.dbConnections)],
                ].map(([label, value]) => (
                  <div key={String(label)} className="rounded-md border bg-gray-50 p-2.5">
                    <p className="text-xs text-gray-600">{label}</p>
                    <p className="mt-0.5 break-words text-sm font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-gray-500">{t.checkedAt}: {fmtTime(data.health.checkedAt)}</p>
            </div>

            {/* 2. Maintenance Mode */}
            <div className="space-y-3 rounded-md border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold">{t.sectionMaintenance}</h3>
                <Badge status={data.maintenance.enabled ? 'down' : 'healthy'} label={data.maintenance.enabled ? t.maintenanceOn : t.maintenanceOff} />
              </div>
              <p className="text-sm text-gray-600">{t.maintenanceExplain}</p>
              {data.maintenance.enabled && data.maintenance.startedAt && (
                <p className="text-xs text-gray-600">{t.startedAt}: {fmtTime(data.maintenance.startedAt)} · {t.by} {data.maintenance.startedBy || '—'}</p>
              )}
              <div className="grid gap-3 md:grid-cols-2">
                <label className="block text-sm">
                  <span className="font-medium">{t.maintenanceMessage}</span>
                  <textarea
                    value={maintMessage}
                    onChange={(e) => setMaintMessage(e.target.value)}
                    rows={3}
                    maxLength={500}
                    className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  />
                </label>
                <div className="space-y-3">
                  <label className="block text-sm">
                    <span className="font-medium">{t.maintenanceUntil}</span>
                    <input
                      value={maintUntil}
                      onChange={(e) => setMaintUntil(e.target.value)}
                      maxLength={60}
                      placeholder={t.maintenanceUntilHint}
                      className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-medium">{t.whitelistIps}</span>
                    <textarea
                      value={maintWhitelist}
                      onChange={(e) => setMaintWhitelist(e.target.value)}
                      rows={2}
                      className="mt-1 w-full rounded-md border px-3 py-2 font-mono text-xs"
                    />
                    <span className="mt-0.5 block text-xs text-gray-500">{t.whitelistHint}</span>
                  </label>
                </div>
              </div>
              <div>
                {data.maintenance.enabled ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openConfirm(
                      'set_maintenance',
                      { enabled: false, message: maintMessage, until: maintUntil, whitelist: maintWhitelist },
                      t.turnMaintenanceOff,
                      t.maintenanceExplain,
                    )}
                    className="rounded-md border border-green-300 bg-green-50 px-3 py-1.5 text-sm font-medium text-green-800 hover:bg-green-100"
                  >
                    {t.turnMaintenanceOff}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => openConfirm(
                      'set_maintenance',
                      { enabled: true, message: maintMessage, until: maintUntil, whitelist: maintWhitelist },
                      t.turnMaintenanceOn,
                      t.maintenanceExplain,
                    )}
                    className="rounded-md border border-red-300 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-800 hover:bg-red-100"
                  >
                    {t.turnMaintenanceOn}
                  </button>
                )}
              </div>
            </div>

            {/* 3. Cache & Jobs */}
            <div className="space-y-3 rounded-md border p-4">
              <h3 className="text-lg font-bold">{t.sectionCacheJobs}</h3>
              <p className="text-sm text-gray-600">{t.cacheExplain}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {data.caches.map((c) => (
                  <div key={c.namespace} className="rounded-md border bg-gray-50 p-3">
                    <p className="text-sm font-semibold">{cacheLabel(c.namespace)}</p>
                    <p className="mt-1 text-xs text-gray-600">
                      {c.entries} {t.entries} · {c.hits} {t.hits} · {c.misses} {t.misses}
                    </p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openConfirm(
                        'clear_cache', { target: c.namespace },
                        `${t.clearAllCaches}: ${cacheLabel(c.namespace)}`,
                        t.cacheExplain,
                      )}
                      className="mt-2 rounded-md border bg-white px-2.5 py-1 text-xs font-medium hover:bg-gray-100"
                    >
                      {c.namespace === 'app' ? t.clearAppCache : c.namespace === 'query' ? t.clearQueryCache : t.clearTemplateCache}
                    </button>
                  </div>
                ))}
              </div>
              <div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openConfirm('clear_cache', { target: 'all' }, t.clearAllCaches, t.cacheExplain)}
                  className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-100"
                >
                  {t.clearAllCaches}
                </button>
              </div>

              <div className="border-t pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-semibold">{t.jobs}</h4>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-gray-600">
                      {t.jobStatus_pending}: {data.jobs.counts.pending || 0} · {t.jobStatus_failed}: {data.jobs.counts.failed || 0} · {t.jobStatus_completed}: {data.jobs.counts.completed || 0}
                    </span>
                    <button
                      type="button"
                      onClick={() => setJobFilter(jobFilter === 'all' ? 'failed' : 'all')}
                      className="rounded-md border bg-white px-2 py-1 font-medium hover:bg-gray-50"
                    >
                      {jobFilter === 'all' ? t.showFailedOnly : t.showAll}
                    </button>
                  </div>
                </div>
                <p className="mt-1 text-sm text-gray-600">{t.jobsExplain}</p>
                {failedJobs.length === 0 ? (
                  <p className="mt-2 text-sm text-gray-600">{t.noJobs}</p>
                ) : (
                  <div className="mt-2 max-h-72 space-y-2 overflow-auto pr-1">
                    {failedJobs.map((job) => (
                      <div key={job.id} className="rounded-md border p-2 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${JOB_STYLE[job.status] || ''}`}>{jobStatusLabel(job.status)}</span>
                          <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs text-gray-600">{jobKindLabel(job.kind)}</span>
                          <span className="font-medium">{job.title}</span>
                        </div>
                        <p className="mt-1 text-xs text-gray-600">
                          {fmtTime(job.created_at)} · {t.attempts}: {job.attempts}
                          {job.finished_at ? ` · ${fmtTime(job.finished_at)}` : ''}
                        </p>
                        {job.error && <p className="mt-1 break-words text-xs text-red-700">{job.error}</p>}
                        {job.result && <p className="mt-1 break-words text-xs text-gray-600">{job.result}</p>}
                        {job.status !== 'completed' && job.status !== 'cancelled' && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {job.kind === 'email' && job.status === 'failed' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void runAction('retry_job', { id: job.id }, { note: 'From Operations Center' })}
                                className="rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-gray-50"
                              >
                                {t.retry}
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void runAction('cancel_job', { id: job.id }, { note: 'From Operations Center' })}
                              className="rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-gray-50"
                            >
                              {t.cancel}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Backups & Diagnostics */}
            <div className="space-y-3 rounded-md border p-4">
              <h3 className="text-lg font-bold">{t.sectionBackups}</h3>
              <p className="text-sm text-gray-600">{t.backupExplain}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="rounded-md border bg-gray-50 p-3 text-sm">
                  <p className="font-semibold">{t.latestAutomaticBackup}</p>
                  {data.backups.latestAutomatic ? (
                    <p className="mt-1 text-gray-700">
                      {fmtTime(data.backups.latestAutomatic.created_at)} · {fmtBytes(Number(data.backups.latestAutomatic.size_bytes))} · {data.backups.latestAutomatic.status === 'completed' ? t.backupCompleted : t.backupFailed}
                    </p>
                  ) : <p className="mt-1 text-gray-600">{t.noBackupYet}</p>}
                </div>
                <div className="rounded-md border bg-gray-50 p-3 text-sm">
                  <p className="font-semibold">{t.latestBackup}</p>
                  {data.backups.latestAny ? (
                    <p className="mt-1 text-gray-700">
                      {fmtTime(data.backups.latestAny.created_at)} · {fmtBytes(Number(data.backups.latestAny.size_bytes))} · {data.backups.latestAny.status === 'completed' ? t.backupCompleted : t.backupFailed}
                    </p>
                  ) : <p className="mt-1 text-gray-600">{t.noBackupYet}</p>}
                </div>
              </div>
              <div className="rounded-md border bg-gray-50 p-3">
                <p className="font-semibold text-sm">{t.backupSchedule}</p>
                <p className="mt-0.5 text-xs text-gray-600">{t.backupScheduleHint}</p>
                <div className="mt-2 flex flex-wrap items-end gap-3">
                  <label className="block text-sm">
                    <span className="font-medium">{t.backupTimeLabel}</span>
                    <input
                      type="time"
                      value={backupTime}
                      onChange={(e) => setBackupTime(e.target.value)}
                      className="mt-1 block rounded-md border bg-white px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="flex items-center gap-2 pb-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4"
                      checked={backupEnabled}
                      onChange={(e) => setBackupEnabled(e.target.checked)}
                    />
                    {t.backupScheduleEnabled}
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const [h, m] = backupTime.split(':').map(Number);
                      await runAction(
                        'save_backup_schedule',
                        { hour: h, minute: m, enabled: backupEnabled },
                        { successText: t.backupScheduleSaved },
                      );
                    }}
                    className="rounded-md border bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                  >
                    {t.saveBackupSchedule}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <label className="block text-sm">
                  <span className="font-medium">{t.manualBackupNote}</span>
                  <input
                    value={backupNote}
                    onChange={(e) => setBackupNote(e.target.value)}
                    maxLength={200}
                    className="mt-1 w-64 rounded-md border px-3 py-2 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    const ok = await runAction('trigger_backup', {}, { note: backupNote });
                    if (ok) setBackupNote('');
                  }}
                  className="rounded-md border bg-white px-3 py-2 text-sm font-medium hover:bg-gray-50 disabled:opacity-50"
                >
                  {t.manualBackup}
                </button>
              </div>
              <div>
                <h4 className="font-semibold">{t.backupHistory}</h4>
                {data.backups.items.length === 0 ? (
                  <p className="mt-1 text-sm text-gray-600">{t.noBackupYet}</p>
                ) : (
                  <div className="mt-2 overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-left">
                        <tr>
                          <th className="p-2">{t.backupTime}</th>
                          <th className="p-2">{t.backupKind}</th>
                          <th className="p-2">{t.backupSize}</th>
                          <th className="p-2">{t.backupStatus}</th>
                          <th className="p-2">{t.download}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.backups.items.map((b) => (
                          <tr key={b.id} className="border-t">
                            <td className="p-2">{fmtTime(b.created_at)}</td>
                            <td className="p-2">{b.kind}</td>
                            <td className="p-2">{fmtBytes(Number(b.size_bytes))}</td>
                            <td className="p-2">{b.status === 'completed' ? t.backupCompleted : t.backupFailed}</td>
                            <td className="p-2">
                              {b.status === 'completed' ? (
                                <a href={`/api/admin/ops/backups/${encodeURIComponent(b.id)}/download`} className="underline">{t.download}</a>
                              ) : <span className="text-gray-500">{t.noDownload}</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="border-t pt-3">
                <h4 className="font-semibold">{t.diagnostics}</h4>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-md border bg-gray-50 p-2.5 text-sm">
                    <p className="text-xs text-gray-600">{t.backupSize}</p>
                    <p className="font-semibold">{fmtBytes(data.diagnostics.db.dbBytes)}</p>
                    <p className="text-xs text-gray-600">WAL: {fmtBytes(data.diagnostics.db.walBytes)}</p>
                  </div>
                  <div className="rounded-md border bg-gray-50 p-2.5 text-sm">
                    <p className="text-xs text-gray-600">{t.pageCount}</p>
                    <p className="font-semibold">{data.diagnostics.db.pageCount} × {data.diagnostics.db.pageSize} B</p>
                    <p className="text-xs text-gray-600">{t.journalMode}: {data.diagnostics.db.journalMode}</p>
                  </div>
                  <div className="rounded-md border bg-gray-50 p-2.5 text-sm">
                    <p className="text-xs text-gray-600">{t.dbConnections}</p>
                    <p className="font-semibold">{data.diagnostics.db.connections}</p>
                    <p className="text-xs text-gray-600">{data.diagnostics.db.driver}</p>
                  </div>
                  <div className="rounded-md border bg-gray-50 p-2.5 text-sm">
                    <p className="text-xs text-gray-600">{t.activeSessions}</p>
                    <p className="font-semibold">{data.diagnostics.activeSessions}</p>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 lg:grid-cols-2">
                  <div className="overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                      <thead className="bg-gray-50 text-left">
                        <tr><th className="p-2">{t.table}</th><th className="p-2 text-right">{t.rows}</th></tr>
                      </thead>
                      <tbody>
                        {data.diagnostics.tables.map((row) => (
                          <tr key={row.table} className="border-t">
                            <td className="p-2 font-mono text-xs">{row.table}</td>
                            <td className="p-2 text-right">{row.rows}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="rounded-md border p-3 text-sm">
                    <p className="font-semibold">{t.slowQueries}</p>
                    <p className="text-xs text-gray-600">{t.slowQueryExplain}</p>
                    <p className="mt-1 text-xs text-gray-700">
                      {t.queryTotal}: {data.diagnostics.slow.total} · {t.querySlow}: {data.diagnostics.slow.slow} · {t.queryMax}: {data.diagnostics.slow.maxMs} {t.lastMs}
                    </p>
                    {data.diagnostics.slow.samples.length === 0 ? (
                      <p className="mt-1 text-xs text-gray-600">{t.noSlowQueries}</p>
                    ) : (
                      <ul className="mt-1 max-h-48 space-y-1 overflow-auto">
                        {data.diagnostics.slow.samples.map((q, idx) => (
                          <li key={`${q.at}-${idx}`} className="rounded border bg-gray-50 p-1.5 text-xs">
                            <span className="font-semibold">{q.ms} {t.lastMs}</span> · {fmtTime(q.at)}
                            <p className="break-words font-mono text-[11px] text-gray-700">{q.sql}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* 5. Logs */}
            <div className="space-y-3 rounded-md border p-4">
              <h3 className="text-lg font-bold">{t.sectionLogs}</h3>
              <p className="text-sm text-gray-600">{t.logsFilterExplain}</p>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-sm">
                  <span className="text-xs font-medium text-gray-700">{t.logKind}</span>
                  <select value={logFilters.kind} onChange={(e) => setLogFilters({ ...logFilters, kind: e.target.value })} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm">
                    <option value="all">{t.kindAll}</option>
                    <option value="system">{t.kindSystem}</option>
                    <option value="server">{t.kindServer}</option>
                  </select>
                </label>
                <label className="text-sm">
                  <span className="text-xs font-medium text-gray-700">{t.level}</span>
                  <select value={logFilters.level} onChange={(e) => setLogFilters({ ...logFilters, level: e.target.value })} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm">
                    <option value="">{t.levelAll}</option>
                    <option value="info">{t.levelInfo}</option>
                    <option value="warn">{t.levelWarn}</option>
                    <option value="error">{t.levelError}</option>
                    <option value="critical">{t.levelCritical}</option>
                  </select>
                </label>
                <label className="text-sm">
                  <span className="text-xs font-medium text-gray-700">{t.fromDate}</span>
                  <input type="date" value={logFilters.from} onChange={(e) => setLogFilters({ ...logFilters, from: e.target.value })} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm" />
                </label>
                <label className="text-sm">
                  <span className="text-xs font-medium text-gray-700">{t.toDate}</span>
                  <input type="date" value={logFilters.to} onChange={(e) => setLogFilters({ ...logFilters, to: e.target.value })} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm" />
                </label>
                <label className="text-sm">
                  <span className="text-xs font-medium text-gray-700">{t.actor}</span>
                  <input value={logFilters.actor} onChange={(e) => setLogFilters({ ...logFilters, actor: e.target.value })} placeholder={t.actorPlaceholder} maxLength={120} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm" />
                </label>
                <label className="text-sm">
                  <span className="text-xs font-medium text-gray-700">{t.module}</span>
                  <input value={logFilters.module} onChange={(e) => setLogFilters({ ...logFilters, module: e.target.value })} placeholder={t.modulePlaceholder} maxLength={120} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm" />
                </label>
                <label className="text-sm lg:col-span-2">
                  <span className="text-xs font-medium text-gray-700">{t.searchText}</span>
                  <input value={logFilters.q} onChange={(e) => setLogFilters({ ...logFilters, q: e.target.value })} placeholder={t.searchTextPlaceholder} maxLength={120} className="mt-1 w-full rounded-md border px-2 py-1.5 text-sm" />
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => { setAppliedFilters(logFilters); void loadLogs(logFilters); }}
                  className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
                >
                  {t.applyFilters}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const empty: LogFilters = { kind: 'all', level: '', from: '', to: '', actor: '', module: '', q: '' };
                    setLogFilters(empty); setAppliedFilters(empty); void loadLogs(empty);
                  }}
                  className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
                >
                  {t.resetFilters}
                </button>
                <a href={`/api/admin/logs?${exportBase}&download=csv`} className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50">{t.exportCsv}</a>
                <a href={`/api/admin/logs?${exportBase}&download=json`} className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50">{t.exportJson}</a>
                <span className="text-xs text-gray-600">{logsLoading ? t.loading : `${t.showingLogs}: ${logs.length} ${t.logsUnit}`}</span>
              </div>
              {logsError && <p className="text-sm text-red-700">{logsError}</p>}
              {!logsLoading && logs.length === 0 ? (
                <p className="text-sm text-gray-600">{t.noLogsFound}</p>
              ) : (
                <ol className="max-h-80 space-y-2 overflow-auto pr-1">
                  {logs.map((entry) => (
                    <li key={entry.id} className="rounded-md border bg-gray-50 p-2 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-gray-500">{entry.created_at} UTC</span>
                        <span className={`rounded-full border px-1.5 py-0.5 text-[11px] font-medium uppercase ${LEVEL_STYLE[entry.level] || LEVEL_STYLE.info}`}>{entry.level}</span>
                        <span className="rounded-full border border-gray-200 bg-white px-1.5 py-0.5 text-[11px] text-gray-600">{entry.kind}</span>
                        <span className="font-medium">{entry.summary}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-gray-600">
                        {entry.actor_name ? `${entry.actor_name}${entry.actor_role ? ` (${entry.actor_role})` : ''}` : 'Server'}
                        {entry.action ? ` · ${entry.action}` : ''}{entry.entity ? ` · ${entry.entity}` : ''}
                      </p>
                      {entry.detail && <p className="mt-0.5 break-words text-xs text-gray-600">{entry.detail}</p>}
                    </li>
                  ))}
                </ol>
              )}

              <div className="border-t pt-3">
                <h4 className="font-semibold">{t.retentionTitle}</h4>
                <p className="text-sm text-gray-600">{t.retentionExplain}</p>
                <div className="mt-2 flex flex-wrap items-end gap-3">
                  <label className="text-sm">
                    <span className="font-medium">{t.retentionDays}</span>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={retentionDays}
                      onChange={(e) => setRetentionDays(e.target.value)}
                      className="mt-1 w-28 rounded-md border px-2 py-1.5 text-sm"
                    />
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={retentionArchive} onChange={(e) => setRetentionArchive(e.target.checked)} />
                    {t.retentionArchive}
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      const ok = await runAction('save_log_retention', { days: Number(retentionDays), archiveBeforeDelete: retentionArchive });
                      if (ok && data) { setRetentionDays(String(data.retention.days)); }
                    }}
                    className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
                  >
                    {t.saveRetention}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void runAction('apply_log_retention', {})}
                    className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
                  >
                    {t.applyRetention}
                  </button>
                </div>
              </div>
            </div>

            {/* 6. Feature flags & emergency */}
            <div className="space-y-3 rounded-md border p-4">
              <h3 className="text-lg font-bold">{t.sectionFlags}</h3>
              <p className="text-sm text-gray-600">{t.flagsExplain}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {Object.entries(data.flags).map(([key, enabled]) => (
                  <div key={key} className="flex items-center justify-between gap-3 rounded-md border bg-gray-50 p-3">
                    <div>
                      <p className="text-sm font-semibold">{flagLabel(key)}</p>
                      <p className="text-xs text-gray-600">{enabled ? t.flagOn : t.flagOff}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openConfirm(
                        'set_feature_flag', { flag: key, enabled: !enabled },
                        `${enabled ? t.turnOff : t.turnOn}: ${flagLabel(key)}`,
                        t.flagsExplain,
                      )}
                      className={`rounded-md border px-3 py-1.5 text-sm font-medium ${enabled ? 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100' : 'border-green-300 bg-green-50 text-green-800 hover:bg-green-100'}`}
                    >
                      {enabled ? t.turnOff : t.turnOn}
                    </button>
                  </div>
                ))}
              </div>
              <div className="rounded-md border border-red-200 bg-red-50 p-3">
                <h4 className="font-semibold text-red-900">{t.emergencyTitle}</h4>
                <p className="mt-0.5 text-sm text-red-800">{t.emergencyExplain}</p>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openConfirm('force_logout_all', {}, t.forceLogoutAll, t.emergencyExplain, 'LOGOUT ALL')}
                  className="mt-2 rounded-md border border-red-400 bg-white px-3 py-1.5 text-sm font-semibold text-red-800 hover:bg-red-100"
                >
                  {t.forceLogoutAll}
                </button>
              </div>
            </div>

            {/* 7. Admin accounts */}
            <div className="space-y-3 rounded-md border p-4">
              <h3 className="text-lg font-bold">{t.sectionAdmins}</h3>
              <p className="text-sm text-gray-600">{t.adminsExplain}</p>
              <div className="grid gap-2 md:grid-cols-3">
                <label className="block text-sm">
                  <span className="font-medium">{t.newAdminName}</span>
                  <input
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    maxLength={120}
                    placeholder={t.newAdminNamePlaceholder}
                    className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium">{t.newAdminEmail}</span>
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    maxLength={254}
                    placeholder={t.newAdminEmailPlaceholder}
                    autoComplete="off"
                    className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="font-medium">{t.newAdminPassword}</span>
                  <input
                    type="password"
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    maxLength={200}
                    autoComplete="new-password"
                    className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
                  />
                  <span className="mt-0.5 block text-xs text-gray-500">{t.newAdminPasswordHint}</span>
                </label>
              </div>
              <button
                type="button"
                disabled={busy || adminName.trim().length < 2 || !adminEmail.trim() || adminPassword.length < 8}
                onClick={async () => {
                  const email = adminEmail.trim().toLowerCase();
                  const ok = await runAction('create_admin', { fullName: adminName, email, password: adminPassword }, { successText: `${t.standardAdminDone} ${email}` });
                  if (ok) { setAdminName(''); setAdminEmail(''); setAdminPassword(''); }
                }}
                className="rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-medium text-amber-800 hover:bg-amber-100 disabled:opacity-50"
              >
                {t.createStandardAdmin}
              </button>
              <div className="border-t pt-3">
                <h4 className="font-semibold">{t.adminListTitle}</h4>
                <div className="mt-2 overflow-x-auto rounded-md border">
                  <table className="w-full min-w-[680px] text-sm">
                    <thead className="bg-gray-50 text-left">
                      <tr>
                        <th className="p-2">{t.adminNameCol}</th>
                        <th className="p-2">{t.adminEmailCol}</th>
                        <th className="p-2">{t.adminRoleCol}</th>
                        <th className="p-2">{t.adminCreatedCol}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(data.admins || []).map((a) => {
                        const isSuper = Number(a.is_super_admin || 0) === 1;
                        return (
                          <tr key={a.id} className="border-t">
                            <td className="p-2 whitespace-nowrap">{a.full_name}</td>
                            <td className="p-2 whitespace-nowrap">{a.email}</td>
                            <td className="p-2 whitespace-nowrap">
                              <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${isSuper ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-gray-200 bg-gray-50 text-gray-700'}`}>
                                {isSuper ? t.adminRoleSuper : t.adminRoleStandard}
                              </span>
                            </td>
                            <td className="p-2 whitespace-nowrap">{fmtTime(a.created_at)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {confirmState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md space-y-3 rounded-lg border bg-white p-5 shadow-xl">
            <h3 className="text-lg font-bold">{t.confirmTitle}</h3>
            <p className="text-sm font-medium">{confirmState.title}</p>
            <p className="text-sm text-gray-600">{confirmState.detail}</p>
            <label className="block text-sm">
              <span className="font-medium">{t.reason}</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={2}
                maxLength={300}
                placeholder={t.reasonPlaceholder}
                className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              />
              <span className="mt-0.5 block text-xs text-gray-500">{t.reasonRequired}</span>
            </label>
            {confirmState.phrase && (
              <label className="block text-sm">
                <span className="font-medium">{t.typePhrase} {confirmState.phrase}</span>
                <input
                  value={phrase}
                  onChange={(e) => setPhrase(e.target.value)}
                  className="mt-1 w-full rounded-md border px-3 py-2 font-mono text-sm"
                />
              </label>
            )}
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5" />
              <span>{t.ackCheckbox}</span>
            </label>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="rounded-md border bg-white px-3 py-1.5 text-sm font-medium hover:bg-gray-50"
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                disabled={!confirmReady || busy}
                onClick={() => void submitConfirm()}
                className="rounded-md border border-red-300 bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? t.working : t.confirmAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
