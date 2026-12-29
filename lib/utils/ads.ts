/** The kinds of ad a company can ask for on the advertise page. */
export const AD_TYPES = [
  { value: 'banner', label: 'Banner image', detail: 'A wide picture with a short line of text. An image link is required.' },
  { value: 'text', label: 'Text card', detail: 'Words only, no picture. Good for a short offer or a phone number.' },
  { value: 'sponsored_listing', label: 'Sponsored listing', detail: 'Put one of your homes above the other search results.' },
  { value: 'featured_agent', label: 'Featured agent', detail: 'Show your name and photo beside the search results.' },
] as const;

export type AdType = (typeof AD_TYPES)[number]['value'];

export const AD_TYPE_VALUES: string[] = AD_TYPES.map((type) => type.value);

/** The words to show for an ad type. Unknown types show the stored value. */
export function adTypeLabel(value?: string | null): string {
  return AD_TYPES.find((type) => type.value === value)?.label || value || 'Not set';
}
