/** True for a picture on another site, not one in our own uploads folder. */
export function isRemoteImage(src?: string | null): boolean {
  return typeof src === 'string' && /^https?:\/\//i.test(src);
}

/**
 * Ask the picture host for a smaller file.
 * A card does not need the full size picture, and a smaller file loads faster.
 */
export function imageAtWidth(src: string, width: number, quality = 65): string {
  if (!isRemoteImage(src)) return src;
  try {
    const url = new URL(src);
    if (url.hostname === 'images.unsplash.com') {
      url.searchParams.set('auto', 'format');
      url.searchParams.set('fit', 'crop');
      url.searchParams.set('w', String(width));
      url.searchParams.set('q', String(quality));
    }
    return url.toString();
  } catch {
    return src;
  }
}
