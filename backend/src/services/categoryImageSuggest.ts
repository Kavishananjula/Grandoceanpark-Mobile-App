/**
 * Suggest cover image URL(s) for a menu category.
 * - If GOOGLE_CSE_API_KEY + GOOGLE_CSE_ID are set: **only Google Images** (Custom Search API, `searchType=image`).
 * - If not set: Wallpaperflare + Wikimedia (no Google).
 * Optional: CATEGORY_IMAGE_ALLOW_FALLBACK=1 to use Wallpaperflare/Wikimedia when Google returns fewer than 4.
 */

import { searchWallpaperflareImages } from './wallpaperflareSearch';

const MIN_WIDTH = 800;
const MIN_HEIGHT = 520;
const MIN_PIXELS = MIN_WIDTH * MIN_HEIGHT;
const MIN_BYTES = 12_000;
const DEFAULT_MAX_SUGGESTIONS = 4;

/** Set in .env when GOOGLE_CSE_* is set but you still want Wallpaperflare/Wikimedia if Google returns nothing */
function allowNonGoogleFallback(): boolean {
  const v = String(process.env.CATEGORY_IMAGE_ALLOW_FALLBACK || '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function hasGoogleImageSearch(): boolean {
  const k = String(process.env.GOOGLE_CSE_API_KEY || '').trim();
  const cx = String(process.env.GOOGLE_CSE_ID || '').trim();
  return !!(k && cx);
}

function useSriLankanBias(): boolean {
  const v = String(process.env.CATEGORY_IMAGE_REGION || '').trim().toLowerCase();
  if (v === '0' || v === 'off' || v === 'false' || v === 'none') return false;
  return true;
}

/** Drinks / juice / tea — not "dish" food photography */
function isBeverageCategory(q: string): boolean {
  const s = q.toLowerCase();
  return /\b(drink|drinks|juice|beverage|beverages|tea|coffee|smoothie|soda|cocktail|bar|liquor|wine|beer)\b/.test(
    s,
  );
}

function googleQueryForCategory(userQuery: string): string {
  const q = userQuery.trim();
  if (!useSriLankanBias()) {
    return isBeverageCategory(q)
      ? `${q} beverage drink photography`
      : `${q} food dish professional photo`;
  }
  if (isBeverageCategory(q)) {
    return `${q} Sri Lankan beverages Sri Lanka drink photography`;
  }
  return `${q} Sri Lankan food Sri Lanka dish photography`;
}

function wikimediaQueryForCategory(userQuery: string): string {
  const q = userQuery.trim();
  if (!useSriLankanBias()) {
    return isBeverageCategory(q) ? `${q} drink beverage` : `${q} food`;
  }
  if (isBeverageCategory(q)) {
    return `Sri Lankan ${q} drink beverage Sri Lanka`;
  }
  return `Sri Lankan ${q} food Sri Lanka`;
}

function googleFallbackQuery(userQuery: string): string {
  const q = userQuery.trim();
  if (isBeverageCategory(q)) {
    return `${q} beverages drinks professional photo`;
  }
  return `${q} food dish professional photo`;
}

function pickHttpsUrl(link: string | undefined): string | null {
  if (!link || typeof link !== 'string') return null;
  const t = link.trim();
  if (!/^https:\/\//i.test(t)) return null;
  return t;
}

function isBadImageUrl(url: string): boolean {
  const u = url.toLowerCase();
  if (u.includes('favicon')) return true;
  if (u.endsWith('.svg')) return true;
  if (u.includes('/1x1')) return true;
  if (u.includes('pixel.gif')) return true;
  if (u.includes('avatar') && u.includes('thumb')) return true;
  return false;
}

type GoogleItem = {
  link?: string;
  image?: { width?: number; height?: number; byteSize?: number };
};

function rankGoogleItems(items: GoogleItem[]): GoogleItem[] {
  return [...items].sort((a, b) => {
    const aw = a.image?.width ?? 0;
    const ah = a.image?.height ?? 0;
    const bw = b.image?.width ?? 0;
    const bh = b.image?.height ?? 0;
    const areaA = aw * ah;
    const areaB = bw * bh;
    if (areaB !== areaA) return areaB - areaA;
    const bytesA = a.image?.byteSize ?? 0;
    const bytesB = b.image?.byteSize ?? 0;
    return bytesB - bytesA;
  });
}

/** Up to `max` distinct high-ranked image URLs from one Google result set */
function pickMultipleGoogleUrls(items: GoogleItem[], max: number): string[] {
  const ranked = rankGoogleItems(items);
  const seen = new Set<string>();
  const out: string[] = [];

  const pushFrom = (strict: boolean) => {
    for (const item of ranked) {
      if (out.length >= max) return;
      const url = pickHttpsUrl(item.link);
      if (!url || isBadImageUrl(url) || seen.has(url)) continue;
      const w = item.image?.width ?? 0;
      const h = item.image?.height ?? 0;
      const bytes = item.image?.byteSize ?? 0;
      const area = w * h;
      if (strict) {
        if (area > 0 && area < MIN_PIXELS) continue;
        if (w > 0 && h > 0 && (w < MIN_WIDTH || h < MIN_HEIGHT)) continue;
        if (bytes > 0 && bytes < MIN_BYTES) continue;
      } else {
        if (w > 0 && h > 0 && (w < 500 || h < 320)) continue;
      }
      seen.add(url);
      out.push(url);
    }
  };

  pushFrom(true);
  if (out.length < max) pushFrom(false);
  for (const item of ranked) {
    if (out.length >= max) break;
    const url = pickHttpsUrl(item.link);
    if (!url || isBadImageUrl(url) || seen.has(url)) continue;
    seen.add(url);
    out.push(url);
  }
  return out.slice(0, max);
}

type WikimediaCand = { url: string; w: number; h: number; bytes: number };

async function fetchWikimediaCandidates(gsrsearch: string): Promise<WikimediaCand[]> {
  const wu = new URL('https://commons.wikimedia.org/w/api.php');
  wu.searchParams.set('action', 'query');
  wu.searchParams.set('format', 'json');
  wu.searchParams.set('generator', 'search');
  wu.searchParams.set('gsrsearch', gsrsearch);
  wu.searchParams.set('gsrlimit', '24');
  wu.searchParams.set('gsrnamespace', '6');
  wu.searchParams.set('prop', 'imageinfo');
  wu.searchParams.set('iiprop', 'url|size|dimensions');
  wu.searchParams.set('iiurlwidth', '2048');
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), 14_000);
  const r = await fetch(wu.toString(), { signal: ac.signal });
  clearTimeout(t);
  if (!r.ok) throw new Error(`Wikimedia ${r.status}`);
  const j2 = (await r.json()) as {
    query?: {
      pages?: Record<
        string,
        {
          imageinfo?: {
            url?: string;
            thumburl?: string;
            width?: number;
            height?: number;
            size?: number;
          }[];
        }
      >;
    };
  };
  const pages = j2.query?.pages;
  const out: WikimediaCand[] = [];
  if (!pages) return out;
  for (const p of Object.values(pages)) {
    const ii = p.imageinfo?.[0];
    if (!ii) continue;
    const url = pickHttpsUrl(ii.url || ii.thumburl);
    if (!url || isBadImageUrl(url)) continue;
    out.push({
      url,
      w: ii.width ?? 0,
      h: ii.height ?? 0,
      bytes: ii.size ?? 0,
    });
  }
  return out;
}

function urlsFromWikimediaCandidates(cands: WikimediaCand[], max: number): string[] {
  cands.sort((a, b) => b.w * b.h - a.w * a.h);
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const c of cands) {
    if (urls.length >= max) break;
    if (seen.has(c.url)) continue;
    seen.add(c.url);
    urls.push(c.url);
  }
  return urls;
}

async function googleFetchItems(searchQuery: string): Promise<GoogleItem[]> {
  const key = process.env.GOOGLE_CSE_API_KEY;
  const cx = process.env.GOOGLE_CSE_ID;
  if (!key || !cx) return [];
  const u = new URL('https://www.googleapis.com/customsearch/v1');
  u.searchParams.set('key', key);
  u.searchParams.set('cx', cx);
  u.searchParams.set('q', searchQuery);
  u.searchParams.set('searchType', 'image');
  u.searchParams.set('num', '10');
  u.searchParams.set('safe', 'active');
  u.searchParams.set('imgSize', 'huge');
  u.searchParams.set('imgType', 'photo');
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 14_000);
  const r = await fetch(u.toString(), { signal: ac.signal });
  clearTimeout(timer);
  if (!r.ok) throw new Error(`Google CSE ${r.status}`);
  const j = (await r.json()) as { items?: GoogleItem[] };
  return j.items || [];
}

function mergeUnique(urls: string[], more: string[], max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of [...urls, ...more]) {
    if (!u || seen.has(u)) continue;
    seen.add(u);
    out.push(u);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Returns up to `max` (default 4) image URLs for the category name — for admin gallery picker.
 */
export async function suggestCategoryImages(
  query: string,
  max: number = DEFAULT_MAX_SUGGESTIONS,
): Promise<string[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const cap = Math.min(Math.max(1, max), 10);

  let collected: string[] = [];

  if (hasGoogleImageSearch()) {
    try {
      const items1 = await googleFetchItems(googleQueryForCategory(q));
      collected = pickMultipleGoogleUrls(items1, cap);
      if (collected.length < cap && useSriLankanBias()) {
        const items2 = await googleFetchItems(googleFallbackQuery(q));
        collected = mergeUnique(collected, pickMultipleGoogleUrls(items2, cap), cap);
      }
    } catch (e) {
      console.error('categoryImageSuggest Google CSE:', e);
    }

    if (!allowNonGoogleFallback() || collected.length >= cap) {
      return collected.slice(0, cap);
    }
  }

  try {
    const wfUrls = await searchWallpaperflareImages(q, cap);
    collected = mergeUnique(collected, wfUrls, cap);
  } catch (e) {
    console.error('categoryImageSuggest Wallpaperflare:', e);
  }

  if (collected.length >= cap) return collected.slice(0, cap);

  try {
    let cands = await fetchWikimediaCandidates(wikimediaQueryForCategory(q));
    if (cands.length === 0 && useSriLankanBias()) {
      cands = await fetchWikimediaCandidates(
        isBeverageCategory(q) ? `${q} Sri Lanka drink` : `${q} Sri Lanka food`,
      );
    }
    if (cands.length === 0 && useSriLankanBias()) {
      cands = await fetchWikimediaCandidates(isBeverageCategory(q) ? `${q} beverage` : `${q} food`);
    }
    const wikiUrls = urlsFromWikimediaCandidates(cands, cap);
    collected = mergeUnique(collected, wikiUrls, cap);
  } catch (e) {
    console.error('categoryImageSuggest Wikimedia:', e);
  }

  return collected.slice(0, cap);
}

/** Single best URL (backward compatible). */
export async function suggestCategoryImage(query: string): Promise<string | null> {
  const urls = await suggestCategoryImages(query, 1);
  return urls[0] ?? null;
}
