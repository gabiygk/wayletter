const MAPS_HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|(www\.|maps\.)?google\.(com|co\.jp))$/;

export const isMapsUrl = (s: string) => {
  try { const u = new URL(s); return u.protocol === 'https:' && MAPS_HOSTS.test(u.hostname); } catch { return false; }
};

/** Pull a name and position out of a full Google Maps address. */
export function parseMapsUrl(url: string): { name: string; lat: number | null; lng: number | null } {
  const u = new URL(url);
  const at = url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ?? url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  const path = u.pathname.match(/\/maps\/(?:place|search)\/([^/@]+)/)?.[1];
  const name = decodeURIComponent((path ?? '').replace(/\+/g, ' ')) || u.searchParams.get('q') || u.searchParams.get('query') || '';
  return { name: name.slice(0, 120), lat: at ? +at[1] : null, lng: at ? +at[2] : null };
}

/** Follow a short maps.app.goo.gl link, but never to anywhere that isn't Google Maps. */
export async function openMapsUrl(url: string) {
  for (let i = 0; i < 5; i++) {
    if (!isMapsUrl(url)) return null;
    if (!/goo\.gl$/.test(new URL(url).hostname)) return parseMapsUrl(url);
    const next = (await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(6000) })).headers.get('location');
    if (!next) return null;
    url = new URL(next, url).href;
  }
  return null;
}

/** OpenStreetMap's free search. */
export async function search(q: string, near?: { lat: number; lng: number }) {
  const p = new URLSearchParams({ q, format: 'jsonv2', limit: '1', 'accept-language': 'en' });
  if (near) p.set('viewbox', [near.lng - 0.6, near.lat + 0.5, near.lng + 0.6, near.lat - 0.5].join(','));
  const run = async (bounded: boolean) => {
    if (bounded) p.set('bounded', '1'); else p.delete('bounded');
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${p}`, { headers: { 'User-Agent': 'small-trip-planner/1.0' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`Search failed (${r.status})`);
    const [hit] = (await r.json()) as { lat: string; lon: string; name?: string; category?: string; type?: string }[];
    return hit ? { name: hit.name || q, lat: +hit.lat, lng: +hit.lon, kind: `${hit.category ?? ''} ${hit.type ?? ''}`.trim() } : null;
  };
  return run(!!near);
}
