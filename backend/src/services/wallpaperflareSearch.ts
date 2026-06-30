/**
 * Fetch image URLs from wallpaperflare.com search (server-side HTML parse).
 * Search form: GET https://www.wallpaperflare.com/search?wallpaper=keyword
 */

const BROWSER_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

/** CDN hosts seen on the site: c1, c2, … c4, sometimes "cn" */
const WF_IMG_RE =
  /https:\/\/c[a-z0-9]+\.wallpaperflare\.com\/wallpaper\/[a-zA-Z0-9/_.,%-]+/gi;

function normalizeUrl(raw: string): string | null {
  let u = raw.replace(/&amp;/g, '&').trim();
  if (u.endsWith('.')) u = u.slice(0, -1);
  if (!/^https:\/\/c[a-z0-9]+\.wallpaperflare\.com\/wallpaper\//i.test(u)) return null;
  if (u.includes('/thumb/')) return null;
  return u;
}

/**
 * Returns up to `max` distinct wallpaper image URLs from Wallpaperflare search.
 */
export async function searchWallpaperflareImages(
  query: string,
  max: number,
): Promise<string[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const url = `https://www.wallpaperflare.com/search?wallpaper=${encodeURIComponent(q)}`;
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 16_000);
  let html: string;
  try {
    const r = await fetch(url, {
      signal: ac.signal,
      headers: {
        'User-Agent': BROWSER_UA,
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    clearTimeout(t);
    if (!r.ok) return [];
    html = await r.text();
  } catch {
    clearTimeout(t);
    return [];
  }

  const seen = new Set<string>();
  const out: string[] = [];
  const matches = html.matchAll(WF_IMG_RE);
  for (const m of matches) {
    if (out.length >= max) break;
    const n = normalizeUrl(m[0]);
    if (!n || seen.has(n)) continue;
    seen.add(n);
    out.push(n);
  }

  return out.slice(0, max);
}
