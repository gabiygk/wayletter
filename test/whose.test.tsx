import { expect, it } from 'vitest';
import { cleanFound, emptyTrip, findExisting, isFor, mailLog, mergeBooking, nothingNew, whose, cancels, type Booking, type MailItem } from '../shared/model';
import { scriptFor } from '../src/Mail';

const raw = { type: 'flight' as const, cancelled: false, title: 'United UA 1', from: 'EWR', to: 'ORD', start: '2026-12-25T10:00', end: null, details: 'Seat 1A', address: '', ref: 'AAA111', price: null, currency: 'USD', travelers: 1 };
const got = (who: 'a' | 'b' | null, x: object = {}, id = `m${who}`) => cleanFound({ is_booking: true, bookings: [{ ...raw, ...x }] }, id, who)[0];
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
  const mail = [mine, theirs].map((b, i): MailItem => ({ id: `${i}`, at: `2026-12-1${i}`, who: b.by, from: '', subject: '', status: 'ready', bookings: [b], filed: 'in' }));
  expect(mailLog(trip(mine, theirs), mail).length).toBe(2);
  expect(cancels(got('b', { cancelled: true, ref: '' }), mine)).toBe(false);
  expect(cancels(got('a', { cancelled: true, ref: '' }), mine)).toBe(true);
});
it('makes one ticket found in both inboxes a flight for both', () => {
  const mine = got('a'), same = got('b');
  expect(nothingNew(trip(mine), [same])).toBe(false);
  const both = mergeBooking(mine, same);
  expect([both.id, whose(both)]).toEqual([mine.id, 'both']);
  expect(nothingNew(trip(both), [same])).toBe(true);
  expect(whose(mergeBooking(mine, got('a', { details: 'Seat 9C' }, 'n')))).toBe('a');
});
it('fills in the right address, and keeps the real one out of the page', () => {
  expect(__GMAIL_SCRIPT__).toContain("MY_TRIP_ADDRESS = ''");
  expect(scriptFor('abc@cloudmailin.net', 'b')).toContain("MY_TRIP_ADDRESS = 'abc+b@cloudmailin.net'");
});
