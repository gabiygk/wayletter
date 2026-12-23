import { Preferences } from '@capacitor/preferences';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Ask, Home, Me, Member, TripView } from '../shared/account';
import { cityOf } from '../shared/catalog';
import { applyOps, type Booking, type LookId, type MailItem, type Op, type Spot, type Trip } from '../shared/model';
import { demoMail, demoPeople, demoTrip } from './demo';

export const uid = () => crypto.randomUUID().slice(0, 12);
export const EXAMPLE = 'example';

/** Where the server is. In the browser it's the same address as the page. */
const SERVER = import.meta.env.VITE_API ?? '';
let token = '';
/** The trip on screen. The example never talks to anyone. */
export const here = { trip: '', get example() { return this.trip === EXAMPLE; } };

export class ApiError extends Error { constructor(readonly status: number, message: string) { super(message); } }
export async function ask<T>(what: Ask): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`${SERVER}/api/app`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify(what), signal: AbortSignal.timeout(20_000) });
  } catch { throw new ApiError(0, "Can't get online right now. Check your connection and try again."); }
  const out = await r.json().catch(() => null);
  if (!r.ok || !out) throw new ApiError(r.status, out?.message ?? 'Something went wrong. Try again.');
  return out as T;
}

/** Kept on the phone, so your trips open without internet. */
const keep = {
  get: async <T>(key: string): Promise<T | null> => { try { return JSON.parse((await Preferences.get({ key })).value ?? 'null'); } catch { return null; } },
  set: (key: string, value: unknown) => Preferences.set({ key, value: JSON.stringify(value) }).catch(() => {}),
  del: (key: string) => Preferences.remove({ key }).catch(() => {}),
};

export type Account = { phase: 'loading' | 'new' | 'ready'; me: Me | null; trips: Home['trips']; open: string };
export function useAccount() {
  const [a, setA] = useState<Account>({ phase: 'loading', me: null, trips: [], open: new URLSearchParams(location.search).has('demo') ? EXAMPLE : '' });

  const took = useCallback((home: Home) => { keep.set('home', home); setA((s) => ({ ...s, phase: 'ready', me: home.me, trips: home.trips })); }, []);
  const wipe = useCallback(async () => {
    token = '';
    await Preferences.clear().catch(() => {});
    setA({ phase: 'new', me: null, trips: [], open: '' });
  }, []);
  const refresh = useCallback(async () => {
    if (!token) return;
    // Only an account that's really gone signs you out. Being offline doesn't.
    try { took(await ask<Home>({ do: 'home' })); } catch (e) { if (e instanceof ApiError && e.status === 401) await wipe(); }
  }, [took, wipe]);

  useEffect(() => {
    (async () => {
      token = (await keep.get<string>('token')) ?? '';
      if (!token) return setA((s) => ({ ...s, phase: 'new' }));
      const [home, open] = await Promise.all([keep.get<Home>('home'), keep.get<string>('open')]);
      if (home) setA((s) => ({ phase: 'ready', me: home.me, trips: home.trips, open: s.open || (home.trips.some((t) => t.id === open) ? open! : home.trips.length === 1 ? home.trips[0].id : '') }));
      await refresh();
      setA((s) => (s.phase === 'loading' ? { ...s, phase: 'ready' } : s));
    })();
  }, [refresh]);

  const open = useCallback((id: string) => { keep.set('open', id); setA((s) => ({ ...s, open: id })); }, []);
  const start = async (name: string, face: string) => {
    const got = await ask<{ token: string; me: Me }>({ do: 'start', name, face: face as never });
    token = got.token;
    await keep.set('token', token);
    took({ me: got.me, trips: [] });
  };
  const profile = async (name: string, face: string) => { await ask({ do: 'profile', name, face: face as never }); await refresh(); };
  const create = async (title: string, look: LookId, ops: Op[]) => {
    const v = await ask<TripView>({ do: 'new', title, look });
    // If this part fails the trip is still there, and opening it asks for the cities again.
    await ask({ do: 'edit', trip: v.id, ops }).catch(() => {});
    await refresh();
    open(v.id);
  };
  const join = async (code: string) => { const v = await ask<TripView>({ do: 'join', code }); await refresh(); open(v.id); };
  /** After leaving or deleting a trip. */
  const left = async (id: string) => { keep.del(`trip:${id}`); setA((s) => ({ ...s, open: '', trips: s.trips.filter((t) => t.id !== id) })); await refresh(); };
  const bye = async () => { await ask({ do: 'bye' }); await wipe(); };

  return { ...a, refresh, open: open, now: a.open, start, profile, create, join, left, bye };
}
export type Accounts = ReturnType<typeof useAccount>;

type Data = { trip: Trip; people: Member[]; mail: MailItem[]; address: string };
export type State = { phase: 'loading' | 'offline' | 'gone' } | { phase: 'ready'; data: Data };

export function useTrip(id: string) {
  here.trip = id;
  const example = id === EXAMPLE;
  const [state, setState] = useState<State>(example ? { phase: 'ready', data: { trip: demoTrip, people: demoPeople, mail: demoMail, address: 'sample@cloudmailin.net' } } : { phase: 'loading' });
  const [oops, setOops] = useState('');
  /** Showing the copy kept on the phone, because the server can't be reached. */
  const [away, setAway] = useState(false);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const edits = useRef(0);
  const saved = useRef<Data | null>(null);

  const took = useCallback((v: TripView) => {
    const data: Data = { trip: v.trip, people: v.people, mail: [], address: '' };
    saved.current = data;
    keep.set(`trip:${id}`, v);
    setState({ phase: 'ready', data });
  }, [id]);

  const load = useCallback(async () => {
    if (example) return;
    const mark = edits.current;
    try {
      const v = await ask<TripView>({ do: 'open', trip: id });
      setAway(false);
      // Ignore an answer that was already on its way when someone here made a change.
      if (pending.current === 0 && mark === edits.current) took(v);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 404 || status === 401) return setState({ phase: 'gone' });
      setAway(true);
      setState((s) => (s.phase === 'ready' ? s : saved.current ? { phase: 'ready', data: saved.current } : { phase: 'offline' }));
    }
  }, [id, example, took]);

  useEffect(() => {
    // Show the copy on the phone first, then whatever is new.
    if (!example) keep.get<TripView>(`trip:${id}`).then((old) => {
      if (!old || saved.current) return;
      saved.current = { trip: old.trip, people: old.people, mail: [], address: '' };
      setState((s) => (s.phase === 'loading' ? { phase: 'ready', data: saved.current! } : s));
    });
    load();
    const tick = () => { if (document.visibilityState === 'visible') load(); };
    const t = setInterval(tick, 15_000);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [load, id, example]);

  const local = (f: (d: Data) => Data) => setState((s) => (s.phase === 'ready' ? { phase: 'ready', data: f(s.data) } : s));

  /** Shows the change right away, then saves it. If saving fails, goes back to what's really stored. */
  const edit = useCallback((ops: Op[]): Promise<boolean> => {
    if (!ops.length) return Promise.resolve(true);
    edits.current++;
    local((d) => ({ ...d, trip: applyOps(d.trip, ops) }));
    if (example) return Promise.resolve(true);
    pending.current++;
    const job = queue.current.then(() => ask<TripView>({ do: 'edit', trip: id, ops })).then((v) => {
      saved.current = { trip: v.trip, people: v.people, mail: [], address: '' };
      keep.set(`trip:${id}`, v);
      return true;
    }, (e) => { setOops(e instanceof ApiError && e.status && e.status < 500 ? e.message : "That didn't save. Check your connection and try again."); return false; })
      .then(async (ok) => {
        pending.current--;
        if (pending.current === 0 && !ok) { if (saved.current) setState({ phase: 'ready', data: saved.current }); await load(); }
        return ok;
      });
    queue.current = job;
    return job;
  }, [id, example, load]);

  // Only the example has mail until each person has an address of their own.
  const dropMail = async (m: string) => local((d) => ({ ...d, mail: d.mail.filter((x) => x.id !== m) }));
  const fileMail = async (m: string, filed: 'in' | 'out') => local((d) => ({ ...d, mail: d.mail.map((x) => (x.id === m ? { ...x, filed } : x)) }));
  const retryMail = async (_: string) => {};

  return { state, load, took, edit, dropMail, fileMail, retryMail, oops, setOops, away };
}
export type Store = ReturnType<typeof useTrip>;

export type Found = { name: string; lat: number | null; lng: number | null; kind?: string };
/** What we look a hotel up by. */
export const hotelKey = (b: Booking) => [b.title, b.address, b.to].join('|');
/** Finds a hotel: the town first, then the hotel inside it. Throws if the search is down, so we try again another day. */
export async function findHotel(b: Booking): Promise<Spot | null> {
  if (here.example) return null;
  const look = (q: string, near?: { lat: number; lng: number } | null) => ask<{ place: Found | null }>({ do: 'place', q, near }).then((r) => (r.place?.lat != null && r.place.lng != null ? { lat: r.place.lat, lng: r.place.lng, kind: r.place.kind ?? '' } : null));
  const q = hotelKey(b);
  const town = b.to ? cityOf(b.to) ?? (await look(`${b.to}, Japan`)) : null;
  for (const text of [b.title, b.address]) {
    if (!text) continue;
    const hit = town ? await look(text, { lat: town.lat, lng: town.lng }) : await look(`${text}, Japan`);
    // An address the map doesn't know in full can come back as just the town or district.
    if (hit) return { lat: hit.lat, lng: hit.lng, exact: !/^(boundary|place (?!house))/.test(hit.kind), q };
  }
  return town && { lat: town.lat, lng: town.lng, exact: false, q };
}

export const findPlace = (q: string, near?: { lat: number; lng: number } | null) =>
  here.example ? Promise.resolve(null) : ask<{ place: Found | null }>({ do: 'place', q, near }).then((r) => r.place, () => null);
