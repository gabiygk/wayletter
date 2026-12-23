import { getStore } from '@netlify/blobs';
import { flightIsNear, flightNumber, readFlight, readQuakes, readTsunami, waitFor, type Alert, type FlightNow, type FlightState, type RawFlight, type RawQuake, type RawTsunami } from '../../shared/live';
import type { Booking } from '../../shared/model';

const get = async <T>(url: string): Promise<T> => {
  const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!r.ok) throw new Error(`${new URL(url).pathname} answered ${r.status}`);
  return r.json() as Promise<T>;
};

let news: { at: number; raw: [RawQuake[], RawTsunami[]] } | null = null;
/** Japan Meteorological Agency, asked at most every 45 seconds. Null when it can't be reached. */
export async function readAlerts(now = Date.now()): Promise<Alert[] | null> {
  try {
    if (!news || now - news.at > 45_000) {
      const base = 'https://www.jma.go.jp/bosai';
      news = { at: now, raw: await Promise.all([get<RawQuake[]>(`${base}/quake/data/list.json`), get<RawTsunami[]>(`${base}/tsunami/data/list.json`)]) };
    }
    const order = { tsunami: 0, quake: 1, advisory: 2 };
    return [...readTsunami(news.raw[1], now), ...readQuakes(news.raw[0], now)].sort((a, b) => order[a.kind] - order[b.kind] || b.at.localeCompare(a.at));
  } catch (e) {
    console.error('Could not read quake news', e instanceof Error ? e.message : e);
    return null;
  }
}

/** `tried` moves on every attempt, so a broken or empty answer isn't asked for again right away. */
type Saved = { tried: number; flight: FlightNow | null; state: 'ok' | 'not-found' | 'down' };

async function lookUp(b: Booking, number: string, key: string, now: number): Promise<FlightState> {
  const store = getStore({ name: 'live', consistency: 'strong' });
  const day = b.start.slice(0, 10), id = `flight-${number}-${day}-${b.from.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 20)}`;
  const old = (await store.get(id, { type: 'json' })) as Saved | null;
  const answer = (s: Saved): FlightState => (s.flight ? { state: 'ok', flight: s.flight } : { state: s.state === 'ok' ? 'down' : s.state });
  if (old && now - old.tried < (old.state === 'down' ? 6e5 : waitFor(old.flight, now))) return answer(old);

  // Saved before asking, so two phones open at once don't both spend a look-up.
  await store.setJSON(id, { tried: now, flight: old?.flight ?? null, state: old?.state ?? 'down' } satisfies Saved);
  let next: Saved;
  try {
    const r = await fetch(`https://aerodatabox.p.rapidapi.com/flights/Number/${number}/${day}?dateLocalRole=Departure`, {
      headers: { 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': 'aerodatabox.p.rapidapi.com' }, signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`Flight service answered ${r.status}`);
    const list = r.status === 204 ? [] : ((await r.json()) as RawFlight[]);
    const flight = readFlight(Array.isArray(list) ? list : [], number, b.from, new Date(now).toISOString());
    next = { tried: now, flight, state: flight ? 'ok' : 'not-found' };
  } catch (e) {
    console.error('Flight look-up failed', e instanceof Error ? e.message : e);
    // Keep the last gate we saw. The page says how old it is.
    next = { tried: now, flight: old?.flight ?? null, state: 'down' };
  }
  await store.setJSON(id, next);
  return answer(next);
}

export async function readFlights(bookings: Booking[], now = Date.now()): Promise<Record<string, FlightState>> {
  const key = process.env.FLIGHT_API_KEY;
  const out: Record<string, FlightState> = {};
  // One after another: the free plan allows one question a second, and two tickets on one flight share the answer.
  for (const b of bookings.filter((x) => flightIsNear(x, now)).slice(0, 6)) {
    const number = flightNumber(b);
    out[b.id] = !number ? { state: 'no-number' } : !key ? { state: 'no-key' } : await lookUp(b, number, key, now).catch((): FlightState => ({ state: 'down' }));
  }
  return out;
}
