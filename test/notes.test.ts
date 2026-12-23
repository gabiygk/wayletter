import { expect, it } from 'vitest';
import { applyOps, emptyTrip, Ops, sheetsOf, type Booking, type Note, type Trip } from '../shared/model';
import { linesOf } from '../src/Notes';
import { bedsOf } from '../src/timeline';

const note = (id: string, stop = 's1', more: Partial<Note> = {}): Note => ({ id, stop, text: id, done: false, ...more });

it('writes, ticks off and removes notes, even on a trip saved before notes existed', () => {
  const old = emptyTrip();
  expect(old.notes).toBeUndefined();
  expect(applyOps(old, [{ op: 'remove', list: 'notes', id: 'x' }]).notes).toEqual([]);
  let trip = applyOps(old, Ops.parse([{ op: 'note', item: note('a') }, { op: 'note', item: note('b') }]));
  trip = applyOps(trip, [{ op: 'note', item: note('a', 's1', { done: true }) }]);
  expect(trip.notes).toEqual([note('a', 's1', { done: true }), note('b')]);
  expect(applyOps(trip, [{ op: 'remove', list: 'notes', id: 'a' }]).notes).toEqual([note('b')]);
});
it('keeps notes when a city changes, and drops them only with the city', () => {
  const stop = { id: 's1', city: 'Tokyo', start: '2027-03-21', end: '2027-03-25', lat: null, lng: null };
  const trip = { ...emptyTrip(), stops: [stop], notes: [note('a'), note('b', 's2')] };
  expect(applyOps(trip, [{ op: 'stop', item: { ...stop, city: 'Osaka' } }]).notes).toEqual(trip.notes);
  expect(applyOps(trip, [{ op: 'remove', list: 'stops', id: 's1' }]).notes).toEqual([note('b', 's2')]);
});
it('turns a pasted list into items', () => {
  expect(linesOf('- Sunscreen\n• KitKats\n\n[ ] Socks\n- [x] 2-in-1 pen\n  -5 degree gloves ')).toEqual(['Sunscreen', 'KitKats', 'Socks', '2-in-1 pen', '-5 degree gloves']);
  expect(linesOf('  \n')).toEqual([]);
});
it('gives each person a note, and keeps lines written before notes had names', () => {
  const stop = { id: 's1', city: 'Tokyo', start: '2027-03-21', end: '2027-03-25', lat: null, lng: null };
  const see = (t: Trip) => sheetsOf(t, stop).map((s) => [s.title, s.lines.map((l) => l.id).join()]);
  let trip: Trip = { ...emptyTrip(), stops: [stop], notes: [note('old')] };
  expect(see(trip)).toEqual([['Notes for Tokyo', 'old']]);
  trip = applyOps(trip, Ops.parse([{ op: 'page', item: { id: 'p', stop: 's1', title: "Ben's" } }, { op: 'note', item: note('his', 's1', { page: 'p' }) }]));
  trip = applyOps(trip, [{ op: 'page', item: { id: 's1', stop: 's1', title: "Ana's" } }]);
  expect(see(trip)).toEqual([["Ana's", 'old'], ["Ben's", 'his']]);
  expect(see(applyOps(trip, [{ op: 'remove', list: 'pages', id: 's1' }]))).toEqual([["Ben's", 'his']]);
  expect(applyOps(trip, [{ op: 'remove', list: 'stops', id: 's1' }])).toMatchObject({ notes: [], pages: [] });
});
it('joins nights in a row at one hotel, and nothing else', () => {
  const stop = { id: 's1', city: 'Tokyo', start: '2028-03-26', end: '2028-03-30', lat: null, lng: null };
  const stay = (id: string, title: string, start: string, end: string): Booking => ({ id, type: 'stay', title, from: '', to: 'Tokyo', start, end, details: '', address: '', ref: '', price: null, currency: 'USD', by: null });
  const see = (...s: Booking[]) => bedsOf(stop, s).map((b) => [b.from.slice(8), b.to.slice(8), b.parts.length]);
  expect(see(stay('a', 'Inn', '2028-03-26T15:00', '2028-03-27T10:00'), stay('b', 'inn ', '2028-03-27', '2028-03-28'), stay('c', 'Inn', '2028-03-28', '2028-03-29'))).toEqual([['26', '29', 3], ['29', '30', 1]]);
  expect(see(stay('a', 'Inn', '2028-03-26', '2028-03-28'), stay('b', 'Other', '2028-03-28', '2028-03-30'))).toEqual([['26', '28', 1], ['28', '30', 1]]);
  expect(see(stay('a', 'Inn', '2028-03-26', '2028-03-30'), stay('b', 'Inn', '2028-03-26', '2028-03-30')).length).toBe(2);
});
it('keeps the writing on a note when someone renames it', () => {
  let trip = applyOps(emptyTrip(), Ops.parse([{ op: 'page', item: { id: 'p', stop: 's1', title: 'Ben', kind: 'text' } }, { op: 'write', id: 'p', body: 'One\n\nTwo' }]));
  trip = applyOps(trip, Ops.parse([{ op: 'page', item: { id: 'p', stop: 's1', title: "Ben's diary" } }]));
  expect(trip.pages).toEqual([{ id: 'p', stop: 's1', title: "Ben's diary", kind: 'text', body: 'One\n\nTwo' }]);
});
