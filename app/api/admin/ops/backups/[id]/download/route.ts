import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { getSessionUser, isSuperAdmin } from '@/lib/auth';
import { getBackup } from '@/lib/db';
import { backupFilePath } from '@/lib/ops/backup';
import { rateLimit } from '@/lib/ops/rate-limit';
import { logActivity } from '@/lib/activity';

export const dynamic = 'force-dynamic';

/** Download one database snapshot. Super Admin only. */
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user || !isSuperAdmin(user)) return NextResponse.json({ error: 'Super Admin only.' }, { status: 403 });
  const limit = rateLimit(`ops-backup-download:${user.id}`, 10, 60000);
  if (!limit.ok) return NextResponse.json({ error: 'Too many downloads. Try again shortly.' }, { status: 429 });

  const { id } = await context.params;
  const cleanId = String(id || '').slice(0, 80);
  const backup = getBackup(cleanId);
  if (!backup) return NextResponse.json({ error: 'Backup not found.' }, { status: 404 });
  if (backup.status !== 'completed') return NextResponse.json({ error: 'This backup did not finish, so there is no file to download.' }, { status: 404 });
  const file = backupFilePath(String(backup.filename));
  if (!file) return NextResponse.json({ error: 'The backup file is not on the server disk.' }, { status: 404 });

  let data: Buffer;
  try {
    data = fs.readFileSync(file);
  } catch {
    return NextResponse.json({ error: 'Could not read the backup file.' }, { status: 500 });
  }
  logActivity(user, {
    action: 'ops_backup_download',
    entity: 'ops',
    entityId: cleanId,
    summary: `Downloaded database backup ${backup.filename}`,
    detail: `Result: ${data.length} bytes downloaded`,
  });
  return new NextResponse(data, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(data.length),
      'Content-Disposition': `attachment; filename="${String(backup.filename).replace(/[^A-Za-z0-9._-]/g, '_')}"`,
      'Cache-Control': 'no-store',
    },
  });
}
