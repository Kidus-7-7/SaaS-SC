import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { listLogs, queryLogs, exportLogs, type LogQuery } from '@/lib/db';
import { rateLimit } from '@/lib/ops/rate-limit';

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value);
  // Stop spreadsheet apps from treating a log line as a formula.
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function readFilters(url: URL): LogQuery {
  const kindParam = url.searchParams.get('kind');
  const kind = kindParam === 'server' ? 'server' : kindParam === 'system' ? 'system' : kindParam === 'all' ? 'all' : 'system';
  return {
    kind,
    level: url.searchParams.get('level') || undefined,
    from: url.searchParams.get('from') || undefined,
    to: url.searchParams.get('to') || undefined,
    actor: url.searchParams.get('actor') || undefined,
    module: url.searchParams.get('module') || undefined,
    q: url.searchParams.get('q') || undefined,
  };
}

/**
 * Admins read the Server log, the System log or both.
 * Query: ?kind=server|system|all plus optional level, from, to, actor, module, q.
 * Export: ?download=csv or ?download=json (or format=csv|json).
 */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });

  const url = new URL(request.url);
  const filters = readFilters(url);
  const kind = filters.kind || 'system';
  const format = url.searchParams.get('download') || url.searchParams.get('format');
  const hasFilters = Boolean(filters.level || filters.from || filters.to || filters.actor || filters.module || filters.q);
  const date = new Date().toISOString().slice(0, 10);

  if (format === 'csv' || format === 'json') {
    const limit = rateLimit(`log-export:${user.id}`, 20, 60000);
    if (!limit.ok) return NextResponse.json({ error: 'Too many exports. Wait a moment.' }, { status: 429 });
    const logs = exportLogs(filters, 20000);
    if (format === 'json') {
      return new NextResponse(JSON.stringify(logs, null, 2), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${kind}-log-${date}.json"`,
          'Cache-Control': 'no-store',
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
        'Cache-Control': 'no-store',
      },
    });
  }

  const limitParam = Number(url.searchParams.get('limit') || 50);
  const limit = Number.isFinite(limitParam) ? limitParam : 50;
  if (hasFilters) {
    const logs = queryLogs({ ...filters, limit });
    return NextResponse.json({ kind, logs, count: logs.length });
  }
  return NextResponse.json({ kind, logs: listLogs(kind === 'server' ? 'server' : 'system', limit) });
}
