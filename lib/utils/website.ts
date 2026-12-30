/** Clean a company website address. Empty is allowed and returns null. */
export function normalizeWebsite(input: string): { ok: true; value: string | null } | { ok: false } {
  const text = input.trim();
  if (!text) return { ok: true, value: null };
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (!/^https?:$/.test(url.protocol)) return { ok: false };
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname)) return { ok: false };
    return { ok: true, value: `${url.protocol}//${url.host}${url.pathname === '/' ? '' : url.pathname}` };
  } catch {
    return { ok: false };
  }
}
