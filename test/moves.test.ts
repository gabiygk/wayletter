import { afterEach, expect, it, vi } from 'vitest';
import { applyOps, emptyTrip, Ops, type Booking } from '../shared/model';
import { findHotel, hotelKey } from '../src/api';
import { hotelsOn, swapStops } from '../src/timeline';

const s = (city: string, start: string, end: string) => ({ city, start, end });
const stay = (id: string, start: string, end: string | null, more: Partial<Booking> = {}): Booking => ({ id, type: 'stay', title: id, from: '', to: 'Shintoku', start, end, details: '', address: '', ref: '', price: null, currency: 'USD', by: null, ...more });
afterEach(() => vi.unstubAllGlobals());

it('slips a new city in between and leaves the others alone', () => {
  const list = [s('Hokkaido', '2028-03-28', '2028-04-06'), s('Hakone', '2028-04-06', '2028-04-08'), s('Hakodate', '2028-04-08', '')];
  expect(swapStops(list, 1)).toEqual([list[0], s('Hakodate', '2028-04-06', ''), s('Hakone', '2028-04-06', '2028-04-08')]);
});
it('swaps two cities, keeping their nights and the days they share', () => {
  const list = [s('A', '2028-03-28', '2028-04-06'), s('B', '2028-04-06', '2028-04-08'), s('C', '2028-04-08', '2028-04-09')];
  const next = swapStops(list, 0);
  expect(next).toEqual([s('B', '2028-03-28', '2028-03-30'), s('A', '2028-03-30', '2028-04-08'), list[2]]);
  expect(swapStops(next, 0)).toEqual(list);
  expect(swapStops(list, 2)).toEqual(list);
  expect(swapStops([s('A', '', ''), s('B', '', '')], 0).map((x) => x.city)).toEqual(['B', 'A']);
});
it("knows tonight's hotel", () => {
  const trip = { ...emptyTrip(), bookings: [stay('x', '2028-03-31T15:00', '2028-04-02T10:00'), stay('y', '2028-04-02T15:00', '2028-04-04'), stay('z', '2028-04-06', null)] };
  const on = (d: string | null) => hotelsOn(trip, d).map((b) => b.id).join();
  expect(['2028-03-28', '2028-03-31', '2028-04-01', '2028-04-02', '2028-04-04', '2028-04-05', '2028-04-06', null].map(on)).toEqual(['', 'x', 'x', 'y', 'y', '', 'z', '']);
});
it('saves a spot without touching the rest of the booking', () => {
  const at = { lat: 43, lng: 142, exact: true, q: 'x' };
  const ops = Ops.parse([{ op: 'spot', id: 'x', at }]);
  const trip = { ...emptyTrip(), bookings: [stay('x', '2028-03-31', '2028-04-02', { price: 9 }), stay('y', '2028-04-02', null)] };
  expect(applyOps(trip, ops).bookings).toEqual([{ ...trip.bookings[0], at }, trip.bookings[1]]);
});
it('finds a hotel in its town, or settles for the town', async () => {
  const answers = (map: Record<string, object | null>) => vi.stubGlobal('fetch', vi.fn(async (_: string, o: RequestInit) => Response.json({ place: map[JSON.parse(String(o.body)).q] ?? null })));
  const h = stay('Inn', '2028-03-31', null, { address: '1 Road' });
  const town = { name: 't', lat: 43, lng: 142.8, kind: 'boundary administrative' };
  answers({ 'Shintoku, Japan': town, Inn: { name: 'Inn', lat: 43.1, lng: 142.9, kind: 'tourism hotel' } });
  expect(await findHotel(h)).toEqual({ lat: 43.1, lng: 142.9, exact: true, q: hotelKey(h) });
  answers({ 'Shintoku, Japan': town });
  expect(await findHotel(h)).toMatchObject({ lat: 43, exact: false });
  answers({ 'Shintoku, Japan': town, '1 Road': { ...town, lat: 43.05 } });
  expect(await findHotel(h)).toMatchObject({ lat: 43.05, exact: false });
  vi.stubGlobal('fetch', async () => new Response('{"error":"search"}', { status: 502 }));
  await expect(findHotel(h)).rejects.toThrow();
});
