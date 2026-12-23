import type { Config } from '@netlify/functions';
import { z } from 'zod';
import { body, json, refuse } from '../lib/auth';
import { findPlace } from '../lib/places';

const Ask = z.object({ q: z.string().trim().min(1).max(1500), near: z.object({ lat: z.number(), lng: z.number() }).nullish() });

/** Finds where a place is, from a name or a Google Maps link. */
export default async (req: Request) => {
  const no = refuse(req);
  if (no) return no;
  const ask = Ask.safeParse(await body(req));
  if (!ask.success) return json({ error: 'bad request' }, 400);
  try {
    return json({ place: await findPlace(ask.data.q, ask.data.near ?? undefined) });
  } catch (e) {
    console.error('Place lookup failed', e instanceof Error ? e.message : e);
    return json({ error: 'search' }, 502);
  }
};

export const config: Config = { path: '/api/place', method: 'POST', rateLimit: { windowLimit: 40, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
