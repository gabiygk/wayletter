import { expect, it } from 'vitest';
import { cleanFound, emptyTrip, findExisting, isFor, mailLog, mergeBooking, nothingNew, ridersOf, ridersText, whose, cancels, type Booking, type MailItem } from '../shared/model';
import { scriptFor } from '../src/Mail';
import { timeline } from '../src/timeline';

const raw = { type: 'flight' as const, cancelled: false, title: 'United UA 1', from: 'EWR', to: 'ORD', start: '2028-03-25T10:00', end: null, details: 'Seat 1A', address: '', ref: 'AAA111', price: null, currency: 'USD', travelers: 1 };
const got = (who: 'a' | 'b' | 'c' | null, x: object = {}, id = `m${who}`) => cleanFound({ is_booking: true, bookings: [{ ...raw, ...x }] }, id, who)[0];
const trip = (...bookings: Booking[]) => ({ ...emptyTrip(), bookings });

it('gives a flight to the person whose email it came from', () => {
  expect([got('a'), got('b'), got(null), got('a', { travelers: 2 }), got('a', { travelers: null })].map(whose)).toEqual(['a', 'b', 'both', 'both', 'a']);
  expect([got('a', { type: 'stay' }), got('a', { type: 'train' })].map(whose)).toEqual(['both', 'both']);
});
it('understands flights saved before this existed', () => {
  const { for: _, cancelled: __, ...old } = got('a');
  expect([whose(old), isFor(old, 'a'), isFor(old, 'b')]).toEqual(['a', true, false]);
  expect(whose({ ...old, details: 'Economy, 2 adults' })).toBe('both');
  expect(whose({ ...old, for: 'b' })).toBe('b');
});
it('keeps two tickets on the same flight apart', () => {
  const mine = got('a'), theirs = got('b', { ref: 'BBB222', details: 'Seat 2B' });
  expect(findExisting(trip(mine), theirs)).toBeUndefined();
  expect(nothingNew(trip(mine), [theirs])).toBe(false);
  const mail = [mine, theirs].map((b, i): MailItem => ({ id: `${i}`, at: `2028-03-1${i}`, who: b.by, from: '', subject: '', status: 'ready', bookings: [b], filed: 'in' }));
  expect(mailLog(trip(mine, theirs), mail).length).toBe(2);
  expect(cancels(got('b', { cancelled: true, ref: '' }), mine)).toBe(false);
  expect(cancels(got('a', { cancelled: true, ref: '' }), mine)).toBe(true);
});
it('makes one ticket found in both inboxes a flight for both', () => {
  const mine = got('a'), same = got('b');
  expect(nothingNew(trip(mine), [same])).toBe(false);
  const both = mergeBooking(mine, same);
  expect([both.id, whose(both)]).toEqual([mine.id, ['a', 'b']]);
  expect(nothingNew(trip(both), [same])).toBe(true);
  expect(whose(mergeBooking(mine, got('a', { details: 'Seat 9C' }, 'n')))).toBe('a');
});
it('knows who is on a booking when there are more than two of you', () => {
  const people = { a: 'Ana', b: 'Ben', c: 'Cy' }, two = { ...got('a'), for: ['a', 'b'] };
  expect([isFor(two, 'b'), isFor(two, 'c')]).toEqual([true, false]);
  expect([ridersText(two, people), ridersText(got(null), people), ridersText(two, { a: 'Ana', b: 'Ben' })]).toEqual(['Ana and Ben', '', '']);
  expect(whose(mergeBooking(two, got('c')))).toEqual(['a', 'b', 'c']);
  expect(ridersOf(two, { b: 'Ben', c: 'Cy' })).toEqual(['b']);
});
it('fills in the right address, and keeps the real one out of the page', () => {
  expect(__GMAIL_SCRIPT__).toContain("MY_TRIP_ADDRESS = ''");
  expect(scriptFor('abc@cloudmailin.net', 'b')).toContain("MY_TRIP_ADDRESS = 'abc+b@cloudmailin.net'");
});
it('keeps two hops on one ticket apart, even on the same day', async () => {
  const hop = (id: string, title: string, from: string, to: string, start: string) => got('a', { title, from, to, start }, id);
  const hops = [hop('1', 'United UA 1', 'EWR', 'ORD', '2028-03-25T10:00'), hop('2', 'United UA 2', 'ORD', 'HND', '2028-03-25T15:00'), hop('3', 'United UA 3', 'HND', 'LAX', '2028-04-08T18:00'), hop('4', 'United UA 4', 'LAX', 'SFO', '2028-04-08T15:05')];
  for (const h of hops) expect(findExisting(trip(...hops.filter((x) => x !== h)), h)).toBeUndefined();
  const mail: MailItem[] = [{ id: 'm', at: '2028-03-14', who: 'a', from: '', subject: '', status: 'ready', bookings: hops, filed: 'in' }];
  expect(mailLog(trip(hops[0]), mail).map((r) => !!r.inTrip)).toEqual([true, false, false, false]);
  // Same flight, but the airport is written another way or the time moved.
  expect(findExisting(trip(hops[0]), hop('5', 'United UA 1', 'Newark', 'ORD', '2028-03-25T10:30'))).toBeDefined();
  expect(findExisting(trip(hops[0]), hop('6', 'United UA 9', 'EWR', 'ORD', '2028-03-25T11:30'))).toBeDefined();
});
it('puts connecting flights in the order you take them, across the date line and without a time', () => {
  const hop = (from: string, to: string, start: string) => got('a', { title: `${from}${to}`, from, to, start }, from + to);
  const order = (...b: Booking[]) => timeline(trip(...b)).map((r) => (r.kind === 'leg' ? r.leg.title : ''));
  expect(order(hop('LAX', 'SFO', '2028-04-08T15:05'), hop('HND', 'LAX', '2028-04-08T18:00'))).toEqual(['HNDLAX', 'LAXSFO']);
  expect(order(hop('ORD', 'HND', '2028-03-25'), hop('EWR', 'ORD', '2028-03-25T10:00'))).toEqual(['EWRORD', 'ORDHND']);
  expect(order(hop('HND', 'CTS', '2028-03-29T08:00'), hop('CTS', 'HND', '2028-03-29T20:00'))).toEqual(['HNDCTS', 'CTSHND']);
});
