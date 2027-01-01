import { getDictionary, type Lang, type Dictionary } from '@/lib/i18n';

/**
 * Small in-process cache with three groups the admin can clear separately:
 * app (page/ad picks), query (read results) and template (translations).
 * It is safe to clear at any time; entries are rebuilt on the next request.
 */

export type CacheNamespace = 'app' | 'query' | 'template';
export const CACHE_NAMESPACES: CacheNamespace[] = ['app', 'query', 'template'];

type Entry = { value: unknown; expiresAt: number };
type Bucket = { entries: Map<string, Entry>; hits: number; misses: number; cleared: number };

const globalForCache = globalThis as unknown as { __abdCache?: Record<CacheNamespace, Bucket> };

function buckets(): Record<CacheNamespace, Bucket> {
  if (!globalForCache.__abdCache) {
    globalForCache.__abdCache = {
      app: { entries: new Map(), hits: 0, misses: 0, cleared: 0 },
      query: { entries: new Map(), hits: 0, misses: 0, cleared: 0 },
      template: { entries: new Map(), hits: 0, misses: 0, cleared: 0 },
    };
  }
  return globalForCache.__abdCache;
}

export function cacheGet<T>(namespace: CacheNamespace, key: string): T | undefined {
  const bucket = buckets()[namespace];
  const entry = bucket.entries.get(key);
  if (!entry) {
    bucket.misses += 1;
    return undefined;
  }
  if (entry.expiresAt < Date.now()) {
    bucket.entries.delete(key);
    bucket.misses += 1;
    return undefined;
  }
  bucket.hits += 1;
  return entry.value as T;
}

export function cacheSet(namespace: CacheNamespace, key: string, value: unknown, ttlMs: number) {
  buckets()[namespace].entries.set(key, { value, expiresAt: Date.now() + Math.max(250, ttlMs) });
}

/** Read from the cache, or build and store the value when it is missing. */
export function cached<T>(namespace: CacheNamespace, key: string, ttlMs: number, loader: () => T): T {
  const found = cacheGet<T>(namespace, key);
  if (found !== undefined) return found;
  const value = loader();
  cacheSet(namespace, key, value, ttlMs);
  return value;
}

export function forget(namespace: CacheNamespace, key: string) {
  buckets()[namespace].entries.delete(key);
}

/** Clear one cache group, or all of them. Returns the number of entries removed. */
export function clearOpsCache(target: CacheNamespace | 'all'): number {
  const groups = target === 'all' ? CACHE_NAMESPACES : [target];
  let removed = 0;
  for (const name of groups) {
    const bucket = buckets()[name];
    removed += bucket.entries.size;
    bucket.entries.clear();
    bucket.hits = 0;
    bucket.misses = 0;
    bucket.cleared += 1;
  }
  return removed;
}

export function opsCacheStats() {
  const all = buckets();
  return CACHE_NAMESPACES.map((name) => {
    const bucket = all[name];
    const now = Date.now();
    Array.from(bucket.entries).forEach(([key, entry]) => {
      if (entry.expiresAt < now) bucket.entries.delete(key);
    });
    return {
      namespace: name,
      entries: bucket.entries.size,
      hits: bucket.hits,
      misses: bucket.misses,
      cleared: bucket.cleared,
    };
  });
}

/** Translations are the "template" cache group, so clearing it reloads the wording. */
export function cachedDictionary(lang: Lang): Dictionary {
  return cached('template', `dictionary:${lang}`, 60 * 60 * 1000, () => getDictionary(lang));
}
