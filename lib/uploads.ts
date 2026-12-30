import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

/** A picture or paper file, as saved on the server. */
export type SavedUpload = { url: string; name: string; ext: string };

/**
 * Keep one uploaded file in the uploads folder and return its public path.
 * Returns null when the file is empty or its type is not allowed.
 */
export async function saveUpload(file: File, allowedExts: string[]): Promise<SavedUpload | null> {
  if (!file || file.size === 0) return null;
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!allowedExts.includes(ext)) return null;
  const dir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const name = `${randomUUID()}.${ext}`;
  fs.writeFileSync(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  return { url: `/uploads/${name}`, name, ext };
}
