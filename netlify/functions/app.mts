import type { Config } from '@netlify/functions';
import { Ask } from '../../shared/account';
import { body } from '../lib/auth';
import { answer, Refusal, start, tripFor, whoIs } from '../lib/cloud';
import { readAlerts, readFlights } from '../lib/live';
import { findPlace } from '../lib/places';
import { shelf } from '../lib/shelf';

/** The phone apps. Everyone else has no business calling this from another page. */
const OURS = /^(capacitor:\/\/localhost|https?:\/\/localhost(:\d+)?)$/;

/** The one address the app talks to. */
export default async (req: Request) => {
  const from = req.headers.get('origin') ?? '';
  const headers = { 'Cache-Control': 'no-store', Vary: 'Origin', ...(OURS.test(from) && { 'Access-Control-Allow-Origin': from, 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400' }) };
  const say = (data: unknown, status = 200) => Response.json(data, { status, headers });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  const ask = Ask.safeParse(await body(req));
  if (!ask.success) return say({ message: "That didn't look right." }, 400);
  try {
    const s = shelf(), a = ask.data;
    if (a.do === 'start') return say(await start(s, a.name, a.face));
    const me = await whoIs(s, (req.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
    if (a.do === 'place') return say({ place: await findPlace(a.q, a.near ?? undefined) });
    if (a.do === 'live') {
      const [alerts, flights] = await Promise.all([readAlerts(), tripFor(s, me.id, a.trip).then((x) => readFlights(x.trip.bookings))]);
      return say({ alerts, flights });
    }
    return say(await answer(s, me, a));
  } catch (e) {
    if (e instanceof Refusal) return say({ message: e.message }, e.status);
    console.error(`${ask.data.do} failed`, e instanceof Error ? e.message : e);
    return say({ message: 'Something went wrong. Try again.' }, 502);
  }
};

export const config: Config = { path: '/api/app', method: ['POST', 'OPTIONS'], rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
