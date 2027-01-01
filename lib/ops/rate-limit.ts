/** Simple in-memory rate limiter for the Operations Center endpoints. */

const globalForLimits = globalThis as unknown as { __abdRateLimits?: Map<string, number[]> };

function store() {
  if (!globalForLimits.__abdRateLimits) globalForLimits.__abdRateLimits = new Map();
  return globalForLimits.__abdRateLimits;
}

export function rateLimit(key: string, limit: number, windowMs = 60000): { ok: boolean; retryAfterSeconds: number } {
  const map = store();
  const now = Date.now();
  const cutoff = now - windowMs;
  let times = (map.get(key) || []).filter((t) => t > cutoff);
  if (times.length >= limit) {
    map.set(key, times);
    const oldest = times[0] || now;
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
  }
  times.push(now);
  map.set(key, times);
  // Keep the map small on a long-running server.
  if (map.size > 5000) {
    for (const [k, list] of Array.from(map.entries()) as [string, number[]][]) {
      if (!list.some((t) => t > cutoff)) map.delete(k);
      if (map.size <= 2500) break;
    }
  }
  return { ok: true, retryAfterSeconds: 0 };
}
