import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { cardOf, CODE_LETTERS, MOST_PEOPLE, MOST_TRIPS, readCode, type Ask, type Home, type Invite, type Me, type Member, type Peek, type TripView } from '../../shared/account';
import { applyOps, emptyTrip, whose, type Trip } from '../../shared/model';

/** What the storage has to be able to do. `put` only writes if nothing changed since `tag` was read. */
export type Shelf = {
  get<T>(key: string): Promise<{ data: T; tag: string } | null>;
  put(key: string, data: unknown, tag: string | null): Promise<boolean>;
  del(key: string): Promise<void>;
};

type Account = { id: string; name: string; face: string; hash: string; made: string; trips: string[] };
type Joined = { name: string; face: string; at: string };
type Saved = { id: string; owner: string; people: Record<string, Joined>; trip: Trip; invite: (Invite & { by: string }) | null; /** Set just before a trip is deleted, so nobody can slip in. */ gone?: true };

export class Refusal extends Error { constructor(readonly status: number, message: string) { super(message); } }
const WEEK = 7 * 864e5;
const BIGGEST = 1_500_000;

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const newId = () => randomBytes(9).toString('base64url');
const newCode = () => Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
const u = (id: string) => `people/${id}`, t = (id: string) => `trips/${id}`, i = (code: string) => `invites/${code}`;

/** Reads, changes and saves, starting over if someone else saved in between. `f` returns null to leave things as they are. */
async function change<T>(shelf: Shelf, key: string, f: (now: T) => T | null): Promise<T | null> {
  for (let n = 0; n < 10; n++) {
    const got = await shelf.get<T>(key);
    if (!got) return null;
    const next = f(got.data);
    if (!next) return got.data;
    if (await shelf.put(key, next, got.tag)) return next;
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 120));
  }
  throw new Refusal(409, 'Too many people saving at once. Try again.');
}

const faces = (s: Saved): Member[] => Object.entries(s.people).sort(([, a], [, b]) => a.at.localeCompare(b.at)).map(([id, p]) => ({ id, name: p.name, face: p.face, owner: id === s.owner }));
const view = (s: Saved): TripView => ({ id: s.id, people: faces(s), trip: { ...s.trip, people: Object.fromEntries(faces(s).map((p) => [p.id, p.name])) } });

/** Takes someone off a trip, with the bookings that were only theirs. What everyone shares stays, without their name on it. */
function without(s: Saved, who: string): Saved {
  const { [who]: _, ...people } = s.people;
  const next = Object.entries(people).sort(([, a], [, b]) => a.at.localeCompare(b.at))[0]?.[0] ?? '';
  const bookings = s.trip.bookings.flatMap((b) => {
    const on = whose(b);
    if (on === who) return [];
    const left = Array.isArray(on) ? on.filter((p) => p !== who) : on;
    if (!left.length) return [];
    // Written down, because a flight without a name on it would otherwise change hands.
    return [{ ...b, by: b.by === who ? null : b.by, for: Array.isArray(left) && left.length === 1 ? left[0] : left }];
  });
  return {
    ...s, people, owner: s.owner === who ? next : s.owner, invite: s.invite?.by === who ? null : s.invite,
    trip: { ...s.trip, bookings, places: s.trip.places.map((p) => (p.by === who ? { ...p, by: null } : p)) },
  };
}

export async function whoIs(shelf: Shelf, token: string): Promise<Account> {
  const dot = token.indexOf('.');
  const got = dot > 0 ? await shelf.get<Account>(u(token.slice(0, dot).slice(0, 40).replace(/[^\w-]/g, ''))) : null;
  if (!got || !timingSafeEqual(Buffer.from(got.data.hash), Buffer.from(sha(token.slice(dot + 1))))) throw new Refusal(401, 'Sign in again.');
  return got.data;
}

export async function tripFor(shelf: Shelf, me: string, id: string): Promise<Saved> {
  const got = await shelf.get<Saved>(t(id));
  // The same answer either way, so nobody can find out which trips exist.
  if (!got || got.data.gone || !(me in got.data.people)) throw new Refusal(404, "That trip isn't here any more.");
  return got.data;
}

async function dropTrip(shelf: Shelf, s: Saved) {
  await change<Saved>(shelf, t(s.id), (x) => ({ ...x, gone: true, people: {} }));
  if (s.invite) await shelf.del(i(s.invite.code));
  await shelf.del(t(s.id));
}

/** Returns true when that was the last person, so the trip went too. */
async function takeOff(shelf: Shelf, id: string, who: string) {
  let before: Saved | null = null;
  const after = await change<Saved>(shelf, t(id), (x) => {
    before = x;
    if (x.gone || !(who in x.people)) return null;
    const next = without(x, who);
    return Object.keys(next.people).length ? next : { ...next, gone: true };
  });
  const old = (before as Saved | null)?.invite;
  if (old && (!after?.invite || after.invite.code !== old.code)) await shelf.del(i(old.code));
  if (after && !Object.keys(after.people).length) { await shelf.del(t(id)); return true; }
  return false;
}
const forget = (shelf: Shelf, who: string, id: string) => change<Account>(shelf, u(who), (a) => (a.trips.includes(id) ? { ...a, trips: a.trips.filter((x) => x !== id) } : null));

async function invited(shelf: Shelf, text: string, now: number) {
  const code = readCode(text);
  const link = code ? await shelf.get<{ trip: string }>(i(code)) : null;
  const trip = link ? await shelf.get<Saved>(t(link.data.trip)) : null;
  const inv = trip?.data.invite;
  if (!trip || trip.data.gone || !inv || inv.code !== code || Date.parse(inv.until) < now) throw new Refusal(404, "That code doesn't work. It may be mistyped or too old. Ask for a new one.");
  return { saved: trip.data, inv };
}

type Mine = Exclude<Ask, { do: 'start' | 'place' | 'live' }>;
/** Someone new. The key is shown once and only its fingerprint is kept. */
export async function start(shelf: Shelf, name: string, face: string, now = Date.now()): Promise<{ token: string; me: Me }> {
  const id = newId(), secret = randomBytes(32).toString('base64url');
  await shelf.put(u(id), { id, name, face, hash: sha(secret), made: new Date(now).toISOString(), trips: [] } satisfies Account, null);
  return { token: `${id}.${secret}`, me: { id, name, face } };
}

export async function answer(shelf: Shelf, me: Account, ask: Mine, now = Date.now()): Promise<unknown> {
  const self: Joined = { name: me.name, face: me.face, at: new Date(now).toISOString() };
  switch (ask.do) {
    case 'home': {
      const got = await Promise.all(me.trips.map((id) => shelf.get<Saved>(t(id))));
      const trips = got.flatMap((g) => (g && !g.data.gone && me.id in g.data.people ? [cardOf(view(g.data))] : []));
      return { me: { id: me.id, name: me.name, face: me.face }, trips } satisfies Home;
    }
    case 'profile': {
      const { name, face } = ask;
      await change<Account>(shelf, u(me.id), (a) => ({ ...a, name, face }));
      await Promise.all(me.trips.map((id) => change<Saved>(shelf, t(id), (s) => (s.people[me.id] ? { ...s, people: { ...s.people, [me.id]: { ...s.people[me.id], name, face } } } : null))));
      return { me: { id: me.id, name, face } };
    }
    case 'new': {
      if (me.trips.length >= MOST_TRIPS) throw new Refusal(400, `That's ${MOST_TRIPS} trips already. Delete one first.`);
      const s: Saved = { id: newId(), owner: me.id, people: { [me.id]: self }, trip: { ...emptyTrip(), title: ask.title, look: ask.look }, invite: null };
      await shelf.put(t(s.id), s, null);
      await change<Account>(shelf, u(me.id), (a) => ({ ...a, trips: [...a.trips, s.id] }));
      return view(s);
    }
    case 'open': return view(await tripFor(shelf, me.id, ask.trip));
    case 'edit': {
      await tripFor(shelf, me.id, ask.trip);
      const next = await change<Saved>(shelf, t(ask.trip), (s) => {
        if (s.gone || !(me.id in s.people)) throw new Refusal(404, "That trip isn't here any more.");
        const trip = applyOps(s.trip, ask.ops);
        if (JSON.stringify(trip).length > BIGGEST) throw new Refusal(413, 'This trip is full. Take something off first.');
        return { ...s, trip };
      });
      if (!next) throw new Refusal(404, "That trip isn't here any more.");
      return view(next);
    }
    case 'invite': {
      const s = await tripFor(shelf, me.id, ask.trip);
      // Good for at least another day, or it gets a new one.
      if (s.invite && !ask.fresh && Date.parse(s.invite.until) > now + 864e5) return { code: s.invite.code, until: s.invite.until } satisfies Invite;
      const code = newCode(), until = new Date(now + WEEK).toISOString();
      if (!(await shelf.put(i(code), { trip: s.id }, null))) throw new Refusal(409, 'Try that again.');
      let old = '';
      const next = await change<Saved>(shelf, t(s.id), (x) => { old = x.invite?.code ?? ''; return x.gone || !(me.id in x.people) ? null : { ...x, invite: { code, until, by: me.id } }; });
      if (old) await shelf.del(i(old));
      if (next?.invite?.code !== code) { await shelf.del(i(code)); throw new Refusal(404, "That trip isn't here any more."); }
      return { code, until } satisfies Invite;
    }
    case 'peek': {
      const { saved, inv } = await invited(shelf, ask.code, now);
      return { card: cardOf(view(saved)), by: saved.people[inv.by]?.name ?? '', already: me.id in saved.people } satisfies Peek;
    }
    case 'join': {
      const { saved, inv } = await invited(shelf, ask.code, now);
      if (!me.trips.includes(saved.id) && me.trips.length >= MOST_TRIPS) throw new Refusal(400, `You're on ${MOST_TRIPS} trips already. Leave one first.`);
      const next = await change<Saved>(shelf, t(saved.id), (s) => {
        if (s.people[me.id]) return null;
        if (s.gone || s.invite?.code !== inv.code) throw new Refusal(404, "That code doesn't work any more. Ask for a new one.");
        if (Object.keys(s.people).length >= MOST_PEOPLE) throw new Refusal(400, `This trip is full. It holds ${MOST_PEOPLE} people.`);
        return { ...s, people: { ...s.people, [me.id]: self } };
      });
      if (!next) throw new Refusal(404, "That trip isn't here any more.");
      await change<Account>(shelf, u(me.id), (a) => (a.trips.includes(saved.id) ? null : { ...a, trips: [...a.trips, saved.id] }));
      return view(next);
    }
    case 'leave': {
      await tripFor(shelf, me.id, ask.trip);
      await takeOff(shelf, ask.trip, me.id);
      await forget(shelf, me.id, ask.trip);
      return { ok: true };
    }
    case 'kick': {
      const s = await tripFor(shelf, me.id, ask.trip);
      if (s.owner !== me.id) throw new Refusal(403, 'Only the person who runs the trip can do that.');
      if (ask.who === me.id) throw new Refusal(400, "You can't take yourself off here. Leave the trip instead.");
      // The code goes first, or they could walk straight back in.
      await change<Saved>(shelf, t(s.id), (x) => (x.invite ? { ...x, invite: null } : null));
      if (s.invite) await shelf.del(i(s.invite.code));
      await takeOff(shelf, s.id, ask.who);
      await forget(shelf, ask.who, s.id);
      return view(await tripFor(shelf, me.id, s.id));
    }
    case 'drop': {
      const s = await tripFor(shelf, me.id, ask.trip);
      if (s.owner !== me.id) throw new Refusal(403, 'Only the person who runs the trip can delete it.');
      await dropTrip(shelf, s);
      await Promise.all(Object.keys(s.people).map((p) => forget(shelf, p, s.id)));
      return { ok: true };
    }
    case 'bye': {
      // The account goes last. If something breaks halfway, they can press the button again.
      for (const id of me.trips) await takeOff(shelf, id, me.id);
      const now2 = await shelf.get<Account>(u(me.id));
      for (const id of now2?.data.trips.filter((x) => !me.trips.includes(x)) ?? []) await takeOff(shelf, id, me.id);
      await shelf.del(u(me.id));
      return { ok: true };
    }
  }
}
