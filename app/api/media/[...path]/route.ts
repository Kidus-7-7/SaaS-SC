import { NextResponse } from 'next/server';
import fs from 'node:fs';
import path from 'node:path';
import { UPLOADS_DIR } from '@/lib/uploads';

const TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  pdf: 'application/pdf',
};

/**
 * Send a picture that a seller uploaded. The pictures are not part of the build,
 * so the server reads them from the uploads folder when a buyer asks for them.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await params;
  const name = (parts || []).join('/');
  if (!/^[A-Za-z0-9._-]+$/.test(name)) {
    return new NextResponse('Not found', { status: 404 });
  }
  const file = path.join(UPLOADS_DIR, name);
  if (!fs.existsSync(file)) {
    return new NextResponse('Not found', { status: 404 });
  }
  const type = TYPES[(name.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
  const data = fs.readFileSync(file);
  return new NextResponse(new Uint8Array(data), {
    headers: {
      'content-type': type,
      'cache-control': 'public, max-age=31536000, immutable',
    },
  });
}
