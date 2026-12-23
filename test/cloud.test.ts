import { beforeEach, expect, it } from 'vitest';
import { readCode, showCode, type Ask, type Home, type Invite, type Peek, type TripView } from '../shared/account';
import type { Booking } from '../shared/model';
import { answer, Refusal, start, whoIs, type Shelf } from '../netlify/lib/cloud';

/** Storage that waits a moment, so saves at the same time really do collide. */
let box: Map<string, { data: string; tag: string }>, n = 0;
const wait = () => new Promise((r) => setTimeout(r, Math.random() * 6));
const shelf: Shelf = {
  get: async (k) => { await wait(); const g = box.get(k); return g ? { data: JSON.parse(g.data), tag: g.tag } : null; },
  put: async (k, data, tag) => { await wait(); if ((box.get(k)?.tag ?? null) !== tag) return false; box.set(k, { data: JSON.stringify(data), tag: String(++n) }); return true; },
  del: async (k) => { await wait(); box.delete(k); },
};
beforeEach(() => { box = new Map(); });

type Mine = Parameters<typeof answer>[2];
const join = async (name: string) => {
  const { token, me } = await start(shelf, name, 'cat');
  return { id: me.id, token, ask: async <T = TripView>(a: Mine, now?: number) => (await answer(shelf, await whoIs(shelf, token), a, now)) as T };
};
const no = (p: Promise<unknown>) => p.then(() => 0, (e) => (e instanceof Refusal ? e.status : Promise.reject(e)));
const book = (id: string, x: Partial<Booking> = {}): Ask & { do: 'edit' } => ({ do: 'edit', trip: '', ops: [{ op: 'booking', item: { id, type: 'flight', title: id, from: 'SFO', to: 'HND', start: '2027-03-20', end: null, details: '', address: '', ref: '', price: null, currency: 'USD', by: null, ...x } }] });
const both = async () => {
  const ana = await join('Ana'), ben = await join('Ben');
  const trip = await ana.ask({ do: 'new', title: 'Japan', look: 'neon' });
  const { code } = await ana.ask<Invite>({ do: 'invite', trip: trip.id });
  await ben.ask({ do: 'join', code });
  return { ana, ben, id: trip.id, code };
};

it('lets someone in with a code, and shows them what they are joining first', async () => {
  const { ana, ben, id, code } = await both();
  const cy = await join('Cy');
  const peek = await cy.ask<Peek>({ do: 'peek', code: `Come along! Code: ${showCode(code).toLowerCase()}. See you` });
  expect([peek.card.title, peek.by, peek.already, peek.card.people.map((p) => p.name)]).toEqual(['Japan', 'Ana', false, ['Ana', 'Ben']]);
  expect(await no(cy.ask({ do: 'open', trip: id }))).toBe(404);
  await cy.ask({ do: 'join', code }); await cy.ask({ do: 'join', code });
  expect((await ben.ask({ do: 'open', trip: id })).trip.people).toEqual({ [ana.id]: 'Ana', [ben.id]: 'Ben', [cy.id]: 'Cy' });
  expect((await cy.ask<Home>({ do: 'home' })).trips.length).toBe(1);
});
it('keeps trips apart, and strangers out', async () => {
  const { ana, id } = await both(), eve = await join('Eve');
  const other = await ana.ask({ do: 'new', title: 'Next year', look: 'snow' });
  await ana.ask({ ...book('x'), trip: other.id });
  expect((await ana.ask({ do: 'open', trip: id })).trip.bookings).toEqual([]);
  for (const a of [{ ...book('x'), trip: id }, { do: 'invite', trip: id }, { do: 'leave', trip: id }, { do: 'drop', trip: id }, { do: 'kick', trip: id, who: ana.id }] as Mine[]) expect(await no(eve.ask(a))).toBe(404);
  expect(await no(whoIs(shelf, `${ana.id}.guess`))).toBe(401);
  for (const bad of ['', 'x', '../trips/' + id + '.x', '.']) expect(await no(whoIs(shelf, bad))).toBe(401);
  expect([...box.values()].some((v) => v.data.includes(ana.token.split('.')[1]))).toBe(false);
});
it('stops old codes working', async () => {
  const { ana, ben, id, code } = await both(), cy = await join('Cy');
  expect((await ben.ask<Invite>({ do: 'invite', trip: id })).code).toBe(code);
  expect(await no(cy.ask({ do: 'join', code }, Date.now() + 8 * 864e5))).toBe(404);
  const { code: next } = await ana.ask<Invite>({ do: 'invite', trip: id, fresh: true });
  expect(next).not.toBe(code);
  expect(await no(cy.ask({ do: 'join', code }))).toBe(404);
  expect(await no(cy.ask({ do: 'join', code: 'ZZZZ-ZZZZ' }))).toBe(404);
  await cy.ask({ do: 'join', code: next });
});
it('only lets the person who runs the trip remove people or delete it', async () => {
  const { ana, ben, id, code } = await both();
  expect([await no(ben.ask({ do: 'kick', trip: id, who: ana.id })), await no(ben.ask({ do: 'drop', trip: id }))]).toEqual([403, 403]);
  await ana.ask({ do: 'kick', trip: id, who: ben.id });
  expect(await no(ben.ask({ do: 'open', trip: id }))).toBe(404);
  expect(await no(ben.ask({ do: 'join', code }))).toBe(404);
  expect((await ben.ask<Home>({ do: 'home' })).trips).toEqual([]);
  await ana.ask({ do: 'drop', trip: id });
  expect([...box.keys()].filter((k) => !k.startsWith('people/'))).toEqual([]);
});
it('takes only their own bookings along when someone leaves, and passes the trip on', async () => {
  const { ana, ben, id } = await both();
  for (const b of [book('hers', { by: ana.id, for: ana.id }), book('old', { by: ana.id }), book('shared', { by: ana.id, for: 'both' }), book('his', { by: ben.id }), book('pair', { for: [ana.id, ben.id] }), book('hotel', { type: 'stay', by: ana.id })]) await ana.ask({ ...b, trip: id });
  await ana.ask({ do: 'edit', trip: id, ops: [{ op: 'place', item: { id: 'p', name: 'Zoo', why: '', city: 'Tokyo', art: 'cat', day: null, lat: null, lng: null, by: ana.id } }] });
  await ana.ask({ do: 'leave', trip: id });
  const { trip, people } = await ben.ask({ do: 'open', trip: id });
  expect(trip.bookings.map((b) => [b.id, b.by, b.for])).toEqual([['shared', null, 'both'], ['his', ben.id, ben.id], ['pair', null, ben.id], ['hotel', null, 'both']]);
  expect([trip.places[0].by, people.map((p) => [p.name, p.owner])]).toEqual([null, [['Ben', true]]]);
});
it('leaves nothing behind when an account is deleted', async () => {
  const { ana, ben, id } = await both();
  const alone = await ana.ask({ do: 'new', title: 'Just me', look: 'wave' });
  await ana.ask({ do: 'invite', trip: alone.id });
  await ana.ask({ ...book('shared', { by: ana.id, for: 'both' }), trip: id });
  await ana.ask({ do: 'bye' });
  expect(await no(ana.ask({ do: 'home' }))).toBe(401);
  expect([...box].filter(([k, v]) => k.includes(ana.id) || v.data.includes(ana.id) || v.data.includes('Ana'))).toEqual([]);
  expect(box.has(`trips/${alone.id}`)).toBe(false);
  expect([...box.keys()].filter((k) => k.startsWith('invites/'))).toEqual([]);
  expect((await ben.ask({ do: 'open', trip: id })).trip.bookings.length).toBe(1);
  await ben.ask({ do: 'bye' });
  expect(box.size).toBe(0);
});
it('keeps everything when people save, join and rename at the same moment', async () => {
  const { ana, ben, id, code } = await both(), cy = await join('Cy');
  await Promise.all([ana.ask({ ...book('1'), trip: id }), ben.ask({ ...book('2'), trip: id }), cy.ask({ do: 'join', code }), ben.ask({ do: 'profile', name: 'Benny', face: 'fox' }), ana.ask({ do: 'edit', trip: id, ops: [{ op: 'look', look: 'ramen' }] })]);
  const v = await ana.ask({ do: 'open', trip: id });
  expect([v.trip.bookings.map((b) => b.id).sort(), v.trip.look, v.people.map((p) => p.name).sort()]).toEqual([['1', '2'], 'ramen', ['Ana', 'Benny', 'Cy']]);
});
it('finds a code in whatever was pasted', () => {
  expect(['abcd-efgh', 'ABCDEFGH', ' abcd efgh ', 'wayletter://join/ABCD-EFGH', 'Come plan with me! Type ABCD-EFGH'].map(readCode)).toEqual(Array(5).fill('ABCDEFGH'));
  expect(['', 'ABCD', 'ABCD-EFG0', 'no code here'].map(readCode)).toEqual(['', '', '', '']);
});

it('finds the code in a link, a message or on its own', () => {
  for (const t of ['wayletter://join/BSNX3NN9', 'type BSNX-3NN9. It works', 'bsnx3nn9', ' BSNX 3NN9 ']) expect(readCode(t), t).toBe('BSNX3NN9');
  for (const t of ['', 'wayletter://join/', 'BSNX', 'come to Japan']) expect(readCode(t), t).toBe('');
});
