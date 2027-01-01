import fs from 'node:fs';
import path from 'node:path';
import { DATA_DIR, listLogsBefore, deleteLogsBefore } from '@/lib/db';
import { getLogRetention } from '@/lib/ops/settings';

export const LOG_ARCHIVES_DIR = path.join(DATA_DIR, 'log-archives');

function stamp() {
  return new Date().toISOString().replace(/\.\d+Z$/, 'Z').replace(/[-:]/g, '').replace('T', '-');
}

/**
 * Apply the saved log retention rule: copy old log rows to a JSON archive file
 * (when archiving is on) and then remove them from the database.
 * The newest log rows are never touched.
 */
export function applyLogRetention(): { days: number; deleted: number; archiveFile: string | null; keptRule: boolean } {
  const rule = getLogRetention();
  const cutoff = new Date(Date.now() - rule.days * 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
  const old = listLogsBefore(cutoff, 50000);
  if (old.length === 0) return { days: rule.days, deleted: 0, archiveFile: null, keptRule: rule.archiveBeforeDelete };

  let archiveFile: string | null = null;
  if (rule.archiveBeforeDelete) {
    fs.mkdirSync(LOG_ARCHIVES_DIR, { recursive: true });
    archiveFile = path.join(LOG_ARCHIVES_DIR, `logs-archive-${stamp()}.json`);
    fs.writeFileSync(archiveFile, JSON.stringify({
      archivedAt: new Date().toISOString(),
      cutoffUtc: cutoff,
      retentionDays: rule.days,
      count: old.length,
      logs: old,
    }, null, 2));
  }

  // Delete old rows in small batches. If more than 50,000 rows were old, the next run clears the rest.
  let deleted = 0;
  for (let round = 0; round < 10; round += 1) {
    const n = deleteLogsBefore(cutoff, 5000);
    deleted += n;
    if (n < 5000) break;
  }
  return { days: rule.days, deleted, archiveFile: archiveFile ? path.basename(archiveFile) : null, keptRule: rule.archiveBeforeDelete };
}
