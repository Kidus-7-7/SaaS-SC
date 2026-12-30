import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth';
import { listLogs } from '@/lib/db';

/** Admins read the Server log or the System log separately: /api/admin/logs?kind=server|system */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return NextResponse.json({ error: 'Admins only.' }, { status: 403 });

  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') === 'server' ? 'server' : 'system';
  const limitParam = Number(url.searchParams.get('limit') || 50);
  const limit = Number.isFinite(limitParam) ? limitParam : 50;
  return NextResponse.json({ kind, logs: listLogs(kind, limit) });
}
