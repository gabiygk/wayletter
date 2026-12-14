import { useCallback, useEffect, useRef, useState } from 'react';
import { cityOf } from '../shared/catalog';
import { applyOps, type Booking, type MailItem, type Op, type Spot, type Trip } from '../shared/model';
import { demoMail, demoTrip } from './demo';

export const DEMO = new URLSearchParams(globalThis.location?.search ?? '').has('demo');
export const uid = () => crypto.randomUUID().slice(0, 12);

export class ApiError extends Error { constructor(readonly status: number, message: string) { super(message); } }

export async function call<T>(path: string, data?: unknown): Promise<T> {
  const r = await fetch(`/api/${path}`, data === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const out = await r.json().catch(() => null);
  if (!r.ok || !out) throw new ApiError(r.status, out?.message ?? out?.error ?? 'Something went wrong');
  return out as T;
}

type Data = { trip: Trip; mail: MailItem[]; address: string };
export type State = { phase: 'loading' | 'login' | 'setup' | 'offline'; message?: string } | { phase: 'ready'; data: Data };

export function useTrip() {
  const [state, setState] = useState<State>({ phase: 'loading' });
  const [oops, setOops] = useState('');
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const edits = useRef(0);

  const load = useCallback(async () => {
    if (DEMO) return setState((s) => (s.phase === 'ready' ? s : { phase: 'ready', data: { trip: demoTrip, mail: demoMail, address: 'sample@cloudmailin.net' } }));
    const mark = edits.current;
    try {
      const data = await call<Data>('trip');
      // Ignore an answer that was already on its way when someone here made a change.
      if (pending.current === 0 && mark === edits.current) setState({ phase: 'ready', data });
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      setState((s) => status === 401 ? { phase: 'login' } : status === 503 ? { phase: 'setup', message: (e as Error).message } : s.phase === 'ready' ? s : { phase: 'offline' });
    }
  }, []);

  useEffect(() => {
    load();
    const tick = () => { if (document.visibilityState === 'visible') load(); };
    const t = setInterval(tick, 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [load]);

  const local = (f: (d: Data) => Data) => setState((s) => (s.phase === 'ready' ? { phase: 'ready', data: f(s.data) } : s));

  /** Shows the change right away, then saves it. If saving fails, goes back to what's really stored. */
  const run = useCallback((change: (d: Data) => Data, save: () => Promise<unknown>) => {
    edits.current++;
    local(change);
    if (DEMO) return Promise.resolve(true);
    pending.current++;
    const job = queue.current.then(save).then(() => true, () => { setOops("That didn't save. Check your connection and try again."); return false; })
      .then(async (ok) => { pending.current--; if (pending.current === 0 && !ok) await load(); return ok; });
    queue.current = job;
    return job;
  }, [load]);

  const edit = useCallback((ops: Op[]) => ops.length
    ? run((d) => ({ ...d, trip: applyOps(d.trip, ops) }), () => call('trip', ops))
    : Promise.resolve(true), [run]);
  const dropMail = useCallback((id: string) => run((d) => ({ ...d, mail: d.mail.filter((m) => m.id !== id) }), () => call('mail', { id, action: 'drop' })), [run]);
  const fileMail = useCallback((id: string, filed: 'in' | 'out') => run((d) => ({ ...d, mail: d.mail.map((m) => (m.id === id ? { ...m, filed } : m)) }), () => call('mail', { id, action: filed })), [run]);
  const retryMail = useCallback(async (id: string) => {
    local((d) => ({ ...d, mail: d.mail.map((m) => (m.id === id ? { ...m, status: 'reading', at: new Date().toISOString() } : m)) }));
    await call('mail', { id, action: 'retry' }).catch(() => setOops("Still couldn't read that email."));
    await load();
  }, [load]);

  return { state, load, edit, dropMail, fileMail, retryMail, oops, setOops };
}
export type Store = ReturnType<typeof useTrip>;

export type Found = { name: string; lat: number | null; lng: number | null; kind?: string };
/** What we look a hotel up by. */
export const hotelKey = (b: Booking) => [b.title, b.address, b.to].join('|');
/** Finds a hotel: the town first, then the hotel inside it. Throws if the search is down, so we try again another day. */
export async function findHotel(b: Booking): Promise<Spot | null> {
  if (DEMO) return null;
  const ask = (q: string, near?: { lat: number; lng: number } | null) => call<{ place: Found | null }>('place', { q, near }).then((r) => (r.place?.lat != null && r.place.lng != null ? { lat: r.place.lat, lng: r.place.lng, kind: r.place.kind ?? '' } : null));
  const q = hotelKey(b);
  const town = b.to ? cityOf(b.to) ?? (await ask(`${b.to}, Japan`)) : null;
  for (const text of [b.title, b.address]) {
    if (!text) continue;
    const hit = town ? await ask(text, { lat: town.lat, lng: town.lng }) : await ask(`${text}, Japan`);
    // An address the map doesn't know in full can come back as just the town or district.
    if (hit) return { lat: hit.lat, lng: hit.lng, exact: !/^(boundary|place (?!house))/.test(hit.kind), q };
  }
  return town && { lat: town.lat, lng: town.lng, exact: false, q };
}

export const findPlace = (q: string, near?: { lat: number; lng: number } | null) =>
  DEMO ? Promise.resolve(null) : call<{ place: Found | null }>('place', { q, near }).then((r) => r.place, () => null);
