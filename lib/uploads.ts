import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DATA_DIR } from '@/lib/db';

/** A picture or paper file, as saved on the server. */
export type SavedUpload = { url: string; name: string; ext: string };

/**
 * Uploaded pictures and papers live next to the database, inside DATA_DIR.
 * On the live site DATA_DIR is the Railway disk (/data), so uploads stay after a deploy.
 */
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

export function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Keep one uploaded file in the uploads folder and return its public path.
 * Returns null when the file is empty or its type is not allowed.
 */
export async function saveUpload(file: File, allowedExts: string[]): Promise<SavedUpload | null> {
  if (!file || file.size === 0) return null;
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!allowedExts.includes(ext)) return null;
  const name = `${randomUUID()}.${ext}`;
  ensureUploadsDir();
  fs.writeFileSync(path.join(UPLOADS_DIR, name), Buffer.from(await file.arrayBuffer()));
  return { url: `/uploads/${name}`, name, ext };
}

/** Keep a picture from a listing or a 360 tour, and return its public path. */
export function saveImageBuffer(buffer: Buffer, ext: string): string {
  const safeExt = ext.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const name = `${randomUUID()}.${safeExt}`;
  ensureUploadsDir();
  fs.writeFileSync(path.join(UPLOADS_DIR, name), buffer);
  return `/uploads/${name}`;
}

/**
 * Old versions kept uploads in public/uploads, a folder a new deploy clears.
 * On start, copy any file still there into the disk folder so old links keep working.
 */
export function copyLegacyUploads() {
  const legacy = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(legacy)) return;
  let names: string[] = [];
  try {
    names = fs.readdirSync(legacy);
  } catch {
    return;
  }
  for (const name of names) {
    if (!/^[A-Za-z0-9._-]+$/.test(name)) continue;
    const from = path.join(legacy, name);
    const to = path.join(UPLOADS_DIR, name);
    try {
      if (!fs.statSync(from).isFile() || fs.existsSync(to)) continue;
      ensureUploadsDir();
      fs.copyFileSync(from, to);
    } catch {
      // One unreadable file must not stop the server.
    }
  }
}
