import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR, getDb, insertBackup, listBackups, getBackup, pruneAutomaticBackups } from '@/lib/db';
import { logServer } from '@/lib/activity';

/** Database snapshots on the data disk. Snapshots are only downloaded by a Super Admin. */

export const BACKUPS_DIR = path.join(DATA_DIR, 'backups');

function stamp() {
  return new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '').replace('T', '-');
}

/** Read a SQLite datetime string (YYYY-MM-DD HH:MM:SS, UTC) as a timestamp. */
function sqlTime(value: unknown): number {
  const text = String(value || '').trim();
  if (!text) return 0;
  const iso = text.includes('T') ? text : `${text.replace(' ', 'T')}Z`;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

function pruneOldAutomaticBackups() {
  for (const filename of pruneAutomaticBackups(10)) {
    try { fs.unlinkSync(path.join(BACKUPS_DIR, path.basename(String(filename)))); } catch { /* file already gone */ }
  }
}

/** Make a safe copy of the database and record it in the backup history. */
export function createBackupFile(input: { kind: 'manual' | 'automatic'; note?: string | null; createdBy?: string | null }) {
  const id = randomUUID();
  const filename = `addis-balebet-${input.kind}-${stamp()}-${id.slice(0, 8)}.db`;
  const fullPath = path.join(BACKUPS_DIR, filename);
  try {
    fs.mkdirSync(BACKUPS_DIR, { recursive: true });
    const db = getDb();
    // Move changes from the write-ahead log into the main file first.
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    db.exec(`VACUUM INTO '${fullPath.replace(/'/g, "''")}'`);
    const size = fs.statSync(fullPath).size;
    insertBackup({
      id, filename, size_bytes: size, status: 'completed', kind: input.kind,
      note: input.note ? String(input.note).slice(0, 300) : null, created_by: input.createdBy ?? null,
    });
    if (input.kind === 'automatic') pruneOldAutomaticBackups();
    return { ok: true as const, backup: getBackup(id) };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Backup failed';
    try { if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath); } catch { /* ignore */ }
    try {
      insertBackup({
        id, filename, status: 'failed', kind: input.kind,
        note: input.note ? String(input.note).slice(0, 300) : null, error: message, created_by: input.createdBy ?? null,
      });
    } catch { /* history write failed */ }
    logServer({ level: 'error', action: 'backup', summary: 'Manual backup failed', detail: message.slice(0, 300) });
    return { ok: false as const, error: message };
  }
}

/** Create an automatic backup when the last automatic one is older than a day. */
export function maybeRunAutomaticBackup(): boolean {
  const recent = listBackups(50).find((b) => b.kind === 'automatic' && b.status === 'completed');
  const last = recent ? sqlTime(recent.created_at) : 0;
  if (last && Date.now() - last < 24 * 60 * 60 * 1000) return false;
  const result = createBackupFile({ kind: 'automatic', note: 'Scheduled automatic backup' });
  if (result.ok) {
    logServer({ action: 'backup', summary: `Automatic backup finished (${result.backup?.size_bytes || 0} bytes)` });
  }
  return result.ok;
}

/** Full path of a backup file, only when the recorded name is a plain .db file. */
export function backupFilePath(filename: string): string | null {
  const name = path.basename(String(filename || ''));
  if (!/^[A-Za-z0-9._-]+\.db$/.test(name)) return null;
  const full = path.join(BACKUPS_DIR, name);
  try {
    return fs.existsSync(full) && fs.statSync(full).isFile() ? full : null;
  } catch {
    return null;
  }
}
