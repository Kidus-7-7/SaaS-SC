/**
 * Check an Ethiopian mobile number.
 *
 * These forms are all the same number:
 *   0911 234 567, 0911234567, +251911234567, 251911234567, 0712345678
 * The helper returns one fixed form (+251911234567) or null when the number is wrong.
 */
export function normalizePhone(input: string): string | null {
  const cleaned = String(input || '').replace(/[\s\-().]/g, '');
  if (!/^\+?\d{9,13}$/.test(cleaned)) return null;

  let rest = cleaned;
  if (rest.startsWith('+251')) rest = rest.slice(4);
  else if (rest.startsWith('251')) rest = rest.slice(3);
  else if (rest.startsWith('0')) rest = rest.slice(1);

  // A mobile number has nine digits and starts with 9 or 7.
  if (!/^[79]\d{8}$/.test(rest)) return null;
  return `+251${rest}`;
}

/** The number in the shape most people type it: 0911 234 567. */
export function phoneForDisplay(phone?: string | null): string {
  if (!phone) return '';
  const fixed = normalizePhone(phone);
  if (!fixed) return String(phone);
  const local = `0${fixed.slice(4)}`;
  return `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}`;
}
