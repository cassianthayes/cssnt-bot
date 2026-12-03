const TIKTOK_URL =
  /(?<![\w.-])(?:https?:\/\/)?(?:www\.|m\.|vm\.|vt\.)?tiktok\.com\/[^\s<>"']+/gi;

const TRAILING_PUNCTUATION = /[.,!?;:)\]}>"'…]+$/;

/**
 * Returns the first TikTok link found in a message, normalized to an absolute
 * URL. Bare links such as `tiktok.com/@user/video/123` are also accepted.
 */
export function findTikTokUrl(text: string): string | undefined {
  for (const match of text.matchAll(TIKTOK_URL)) {
    const candidate = match[0].replace(TRAILING_PUNCTUATION, "");
    if (!candidate) continue;

    const absolute = /^https?:\/\//i.test(candidate)
      ? candidate
      : `https://${candidate}`;

    try {
      const url = new URL(absolute);
      if (url.protocol !== "https:" && url.protocol !== "http:") continue;
      if (!/(^|\.)tiktok\.com$/i.test(url.hostname)) continue;
      return url.toString();
    } catch {
      // Not a valid URL; keep looking.
    }
  }

  return undefined;
}
