import type { Config } from '@netlify/functions';
import { z } from 'zod';
import { body, json, refuse } from '../lib/auth';
import { openMapsUrl, search } from '../lib/places';

const Ask = z.object({ q: z.string().trim().min(1).max(1500), near: z.object({ lat: z.number(), lng: z.number() }).nullish() });

/** Finds where a place is, from a name or a Google Maps link. */
export default async (req: Request) => {
  const no = refuse(req);
  if (no) return no;
  const ask = Ask.safeParse(await body(req));
  if (!ask.success) return json({ error: 'bad request' }, 400);
  const { q, near } = ask.data;
  const url = q.match(/https?:\/\/\S+/)?.[0];
  try {
    if (!url) return json({ place: await search(q, near ?? undefined) });
    const found = await openMapsUrl(url);
    if (!found?.name) return json({ place: null });
    const { name, lat, lng } = found;
    if (lat != null && lng != null) {
      // The link already says where it is. The search only adds what kind of place it is, so it may fail.
      const same = await search(name, { lat, lng }).catch(() => null);
      return json({ place: { name, lat, lng, kind: same?.kind ?? '' } });
    }
    const hit = await search(name, near ?? undefined);
    return json({ place: { name, lat: hit?.lat ?? null, lng: hit?.lng ?? null, kind: hit?.kind ?? '' } });
  } catch (e) {
    console.error('Place lookup failed', e instanceof Error ? e.message : e);
    return json({ error: 'search' }, 502);
  }
};

export const config: Config = { path: '/api/place', method: 'POST', rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
