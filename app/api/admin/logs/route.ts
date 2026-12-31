import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { listLogs, listAllLogs } from '@/lib/db';

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  // Stop spreadsheet apps from treating a log line as a formula.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Admins read the Server log or the System log separately: /api/admin/logs?kind=server|system */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });

  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') === 'server' ? 'server' : 'system';
  const download = url.searchParams.get('download');
  const date = new Date().toISOString().slice(0, 10);

  if (download === 'csv' || download === 'json') {
    const logs = listAllLogs(kind);
    if (download === 'json') {
      return new NextResponse(JSON.stringify(logs, null, 2), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${kind}-log-${date}.json"`,
        },
      });
    }
    const columns = ['created_at', 'kind', 'level', 'action', 'actor_name', 'actor_role', 'entity', 'entity_id', 'summary', 'detail'];
    const lines = [columns.join(',')];
    for (const row of logs) {
      lines.push(columns.map((col) => csvCell((row as Record<string, unknown>)[col])).join(','));
    }
    return new NextResponse('\uFEFF' + lines.join('\r\n') + '\r\n', {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${kind}-log-${date}.csv"`,
      },
    });
  }

  const limitParam = Number(url.searchParams.get('limit') || 50);
  const limit = Number.isFinite(limitParam) ? limitParam : 50;
  return NextResponse.json({ kind, logs: listLogs(kind, limit) });
}
