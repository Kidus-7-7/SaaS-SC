import os from 'node:os';
import fs from 'node:fs';
import {
  DATA_DIR, getDb, countActiveSessions, jobStatusCounts, getQueryStats, databaseStats, listBackups,
} from '@/lib/db';
import { emailConfigured } from '@/lib/email';
import { getFeatureFlags } from '@/lib/ops/settings';
import { UPLOADS_DIR } from '@/lib/uploads';

export type HealthStatus = 'healthy' | 'degraded' | 'down';

export type HealthService = {
  key: string;
  label: string;
  status: HealthStatus;
  summary: string;
  detail: string;
};

export type ResourceMetrics = {
  uptimeSeconds: number;
  cpuCores: number;
  load1: number;
  cpuPercent: number;
  memoryTotalBytes: number;
  memoryUsedBytes: number;
  memoryUsedPercent: number;
  processRssBytes: number;
  heapUsedBytes: number;
  diskTotalBytes: number;
  diskFreeBytes: number;
  diskUsedPercent: number;
  activeSessions: number;
  dbConnections: number;
  nodeVersion: string;
  environment: string;
};

export type HealthReport = {
  overall: HealthStatus;
  services: HealthService[];
  resources: ResourceMetrics;
  checkedAt: string;
};

function byteSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) { n /= 1024; i += 1; }
  return `${n >= 10 || i === 0 ? Math.round(n) : n.toFixed(1)} ${units[i]}`;
}

function checkDatabase(): { service: HealthService; latencyMs: number | null } {
  const start = performance.now();
  try {
    getDb().prepare('SELECT 1 AS ok').get();
    const ms = Math.round((performance.now() - start) * 10) / 10;
    if (ms > 500) {
      return { service: { key: 'database', label: 'Database', status: 'degraded', summary: 'Database answers slowly', detail: `Test query took ${ms} ms.` }, latencyMs: ms };
    }
    return { service: { key: 'database', label: 'Database', status: 'healthy', summary: 'Database is connected', detail: `Test query took ${ms} ms.` }, latencyMs: ms };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Database query failed';
    return { service: { key: 'database', label: 'Database', status: 'down', summary: 'Database is not reachable', detail: message.slice(0, 200) }, latencyMs: null };
  }
}

function checkEmail(): HealthService {
  const flags = getFeatureFlags();
  if (!flags.outgoing_emails) {
    return { key: 'email', label: 'Email service', status: 'degraded', summary: 'Outgoing emails are turned off', detail: 'Turn "Outgoing emails" on in Feature flags to send mail again.' };
  }
  if (!emailConfigured()) {
    return { key: 'email', label: 'Email service', status: 'degraded', summary: 'No email key is set', detail: 'Add BREVO_API_KEY, GMAIL credentials or RESEND_API_KEY to send email.' };
  }
  return { key: 'email', label: 'Email service', status: 'healthy', summary: 'Email service is set up', detail: 'A mail provider key is present on the server.' };
}

function checkStorage(): HealthService & { disk?: { total: number; free: number; usedPercent: number } } {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.accessSync(DATA_DIR, fs.constants.W_OK);
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    let uploads = 0;
    try { uploads = fs.readdirSync(UPLOADS_DIR).length; } catch { uploads = 0; }
    let total = 0;
    let free = 0;
    try {
      const stat = fs.statfsSync(DATA_DIR);
      total = Number(stat.blocks) * Number(stat.bsize);
      free = Number(stat.bavail) * Number(stat.bsize);
    } catch {
      total = 0;
      free = 0;
    }
    const usedPercent = total > 0 ? Math.round(((total - free) / total) * 100) : 0;
    const low = total > 0 && (free / total < 0.05 || free < 100 * 1024 * 1024);
    if (low) {
      return {
        key: 'storage', label: 'File storage', status: 'degraded', summary: 'Disk space is low',
        detail: `${byteSize(free)} free of ${byteSize(total)} · ${uploads} uploaded files.`,
        disk: { total, free, usedPercent },
      };
    }
    return {
      key: 'storage', label: 'File storage', status: 'healthy', summary: 'Storage is writable',
      detail: total > 0 ? `${byteSize(free)} free of ${byteSize(total)} · ${uploads} uploaded files.` : `${uploads} uploaded files.`,
      disk: { total, free, usedPercent },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Storage check failed';
    return { key: 'storage', label: 'File storage', status: 'down', summary: 'Storage is not writable', detail: message.slice(0, 200) };
  }
}

function checkJobs(): HealthService {
  try {
    const counts = jobStatusCounts();
    if (counts.failed > 0) {
      return { key: 'jobs', label: 'Background jobs', status: 'degraded', summary: `${counts.failed} failed job(s) need attention`, detail: `${counts.pending} waiting · ${counts.completed} completed · ${counts.cancelled} cancelled.` };
    }
    return { key: 'jobs', label: 'Background jobs', status: 'healthy', summary: 'Job queue is working', detail: `${counts.pending} waiting · ${counts.completed} completed · ${counts.cancelled} cancelled.` };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Job check failed';
    return { key: 'jobs', label: 'Background jobs', status: 'down', summary: 'Job queue could not be read', detail: message.slice(0, 200) };
  }
}

/** Check every key service and gather resource numbers for the health panel. */
export function runHealthCheck(): HealthReport {
  const dbCheck = checkDatabase();
  const storageCheck = checkStorage();
  const services: HealthService[] = [
    {
      key: 'app', label: 'API / application server', status: 'healthy',
      summary: 'Server is running',
      detail: `Node ${process.version} · ${process.env.NODE_ENV || 'development'}`,
    },
    dbCheck.service,
    checkEmail(),
    { key: storageCheck.key, label: storageCheck.label, status: storageCheck.status, summary: storageCheck.summary, detail: storageCheck.detail },
    checkJobs(),
  ];

  const cpus = os.cpus().length || 1;
  const load1 = os.loadavg()[0] || 0;
  const cpuPercent = Math.min(100, Math.round((load1 / cpus) * 100));
  const memoryTotal = os.totalmem();
  const memoryUsed = Math.max(0, memoryTotal - os.freemem());
  const mem = process.memoryUsage();
  let dbSize = 0;
  try { dbSize = databaseStats().dbBytes; } catch { dbSize = 0; }
  let activeSessions = 0;
  try { activeSessions = countActiveSessions(15); } catch { activeSessions = 0; }
  void dbSize;
  void listBackups;

  const disk = storageCheck.disk || { total: 0, free: 0, usedPercent: 0 };
  const resources: ResourceMetrics = {
    uptimeSeconds: Math.round(process.uptime()),
    cpuCores: cpus,
    load1: Math.round(load1 * 100) / 100,
    cpuPercent,
    memoryTotalBytes: memoryTotal,
    memoryUsedBytes: memoryUsed,
    memoryUsedPercent: memoryTotal > 0 ? Math.round((memoryUsed / memoryTotal) * 100) : 0,
    processRssBytes: mem.rss,
    heapUsedBytes: mem.heapUsed,
    diskTotalBytes: disk.total,
    diskFreeBytes: disk.free,
    diskUsedPercent: disk.usedPercent,
    activeSessions,
    dbConnections: 1,
    nodeVersion: process.version,
    environment: process.env.NODE_ENV || 'development',
  };

  const overall: HealthStatus = services.some((s) => s.status === 'down')
    ? 'down'
    : services.some((s) => s.status === 'degraded')
      ? 'degraded'
      : 'healthy';

  return { overall, services, resources, checkedAt: new Date().toISOString() };
}

/** Extra read-only data for the diagnostics panel. */
export function opsOverviewExtras() {
  const query = getQueryStats();
  const jobs = jobStatusCounts();
  const backups = listBackups(25);
  const latestAutomatic = backups.find((b) => b.kind === 'automatic') || null;
  const latestAny = backups[0] || null;
  return { query, jobs, backups, latestAutomatic, latestAny, byteSize };
}
