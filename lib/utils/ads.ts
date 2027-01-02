/** The kinds of ad a company can ask for on the advertise page. */
export const AD_TYPES = [
  { value: 'banner', label: 'Banner image', detail: 'A wide picture with a short line of text. A picture is required.' },
  { value: 'text', label: 'Text card', detail: 'Words only, no picture. Good for a short offer or a phone number.' },
  { value: 'sponsored_listing', label: 'Sponsored listing', detail: 'Put one of your homes above the other search results.' },
  { value: 'featured_agent', label: 'Featured agent', detail: 'Show your name and photo beside the search results.' },
] as const;

export type AdType = (typeof AD_TYPES)[number]['value'];

export const AD_TYPE_VALUES: string[] = AD_TYPES.map((type) => type.value);

/** How many days an ad is shown after it is paid and approved (one paid month). */
export const AD_SHOWN_DAYS = 30;

/** Where an ad can show, and what one month (30 shown days) costs. The server uses this price. */
export const AD_SLOTS = [
  { value: 'home', label: 'Home page banner', price: 12000, detail: 'Top card on the home page, seen by every visitor.' },
  { value: 'home2', label: 'Home page second banner', price: 8000, detail: 'A second card on the home page, right below the first one.' },
  { value: 'list', label: 'Listing pages', price: 9000, detail: 'Shown beside search results for buyers who are ready to act.' },
  { value: 'list2', label: 'Listing pages second box', price: 7000, detail: 'A second card beside search results, right below the first one.' },
  { value: 'sidebar', label: 'Property sidebar', price: 6000, detail: 'Next to the contact card on every property page.' },
] as const;

export const AD_SLOT_VALUES: string[] = AD_SLOTS.map((slot) => slot.value);

export function adSlotLabel(value?: string | null) {
  return AD_SLOTS.find((slot) => slot.value === value)?.label || value || 'Not set';
}

export function adSlotPrice(value?: string | null) {
  return AD_SLOTS.find((slot) => slot.value === value)?.price ?? 0;
}

/** The words to show for an ad type. Unknown types show the stored value. */
export function adTypeLabel(value?: string | null): string {
  return AD_TYPES.find((type) => type.value === value)?.label || value || 'Not set';
}

/**
 * Clean the website link of an ad. The link is required.
 * "example.com" becomes "https://example.com". Only http and https links are allowed.
 */
export function normalizeAdLink(input: unknown): { ok: true; value: string } | { ok: false } {
  const text = String(input ?? '').trim();
  if (!text || text.length > 500) return { ok: false };
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (!/^https?:$/.test(url.protocol)) return { ok: false };
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url.hostname)) return { ok: false };
    return { ok: true, value: url.toString() };
  } catch {
    return { ok: false };
  }
}
