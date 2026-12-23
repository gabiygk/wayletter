import { expect, it } from 'vitest';
import { CITIES, IDEAS, POPULAR, sceneOf, cityOf, isFarIsland } from '../shared/catalog';
import { applyOps, emptyTrip, Ops, type Booking, type Place, type Trip } from '../shared/model';
import { nightsOf, plansOf, renameOps } from '../src/timeline';

const stay = (title: string, start: string, end: string | null): Booking => ({ id: title, type: 'stay', title, from: '', to: '', start, end, details: '', address: '', ref: '', price: null, currency: 'USD', by: null });
const place = (id: string, city: string, day: string | null): Place => ({ id, name: id, why: '', city, art: 'star', day, lat: null, lng: null, by: null });
const trip: Trip = { ...emptyTrip(), stops: [
  { id: 't', city: 'Tokyo', start: '2028-03-26', end: '2028-03-28', lat: null, lng: null },
  { id: 'h', city: 'hokkaido', start: '2028-03-28', end: '2028-04-06', lat: null, lng: null },
  { id: 'k', city: 'hakone', start: '2028-04-06', end: '2028-04-08', lat: null, lng: null },
  { id: 't2', city: 'Tokyo', start: '2028-04-08', end: '2028-04-09', lat: null, lng: null },
], places: [place('a', 'Tokyo', '2028-03-27'), place('b', 'Tokyo', '2028-03-27'), place('c', 'Tokyo', null), place('d', 'hakone', '2028-04-07'), place('e', 'hakone', null), place('f', 'Tokyo', '2028-04-09'), place('g', 'Tokyo', '2028-03-28')] };
const show = (s: string) => plansOf(trip, trip.stops.find((x) => x.id === s)!).map((p) => [p.day, p.places.map((x) => x.id).join('')]);

it('splits a long stop by hotel, across the new year, and shows the empty nights', () => {
  const n = nightsOf(trip.stops[1], [stay('Late', '2028-04-02', '2028-04-04'), stay('Early', '2028-03-31T15:00', '2028-04-02T10:00')]);
  expect(n.map((x) => [x.from, x.to, x.stay?.title ?? null])).toEqual([['2028-03-28', '2028-03-31', null], ['2028-03-31', '2028-04-02', 'Early'], ['2028-04-02', '2028-04-04', 'Late'], ['2028-04-04', '2028-04-06', null]]);
  expect(nightsOf(trip.stops[2], [stay('All', '2028-04-06', '2028-04-08')]).length).toBe(1);
  expect(nightsOf(trip.stops[2], []).map((x) => x.stay)).toEqual([null]);
  expect(nightsOf(trip.stops[2], [stay('Two rooms', '2028-04-06', '2028-04-08'), stay('Second room', '2028-04-06', '2028-04-08')]).length).toBe(2);
});
it('shows every sticker on exactly one stop', () => {
  expect(show('t')).toEqual([['2028-03-27', 'ab'], [null, 'c']]);
  expect(show('h')).toEqual([['2028-03-28', 'g']]);
  expect(show('t2')).toEqual([['2028-04-09', 'f']]);
});
it('renames a stop and keeps its stickers', () => {
  const ops = renameOps(trip, trip.stops[2], 'Izu', cityOf('Izu')!);
  expect(Ops.safeParse(ops).success).toBe(true);
  const next = applyOps(trip, ops);
  expect(next.stops.map((s) => s.city)).toEqual(['Tokyo', 'hokkaido', 'Izu', 'Tokyo']);
  expect(plansOf(next, next.stops[2]).map((p) => p.places.map((x) => x.id).join(''))).toEqual(['d', 'e']);
  expect(next.places.filter((p) => p.city === 'Tokyo').length).toBe(5);
});
it('has a picture for anywhere', () => {
  expect(['hokkaido', 'Izu', 'hakone', 'Hakodate', 'Sendai'].map((c) => sceneOf(c))).toEqual(['snow', 'coast', 'lake', 'harbor', 'festival']);
  expect(sceneOf('Shintoku', { lat: 43.08, lng: 142.84 })).toBe('snow');
  expect(sceneOf('Ito', { lat: 34.97, lng: 139.1 })).toBe('coast');
  expect(sceneOf('Nowhere')).toBe('city');
  expect(['Osaka', 'Nara', 'Miyajima', 'Himeji', 'Shirakawa-go', 'Beppu', 'Okinawa', 'Kagoshima', 'Chiba', 'Kanazawa'].map((c) => sceneOf(c))).toEqual(['canal', 'deer', 'gate', 'castle', 'village', 'onsen', 'island', 'volcano', 'park', 'pine']);
  expect([cityOf('Izumo')?.name, cityOf('Izu Peninsula')?.name, cityOf('Narita Airport')?.name]).toEqual(['Izumo', 'Izu', 'Narita']);
  for (const k of POPULAR) expect(CITIES.some((c) => c.name === k)).toBe(true);
  for (const k of Object.keys(IDEAS)) expect(CITIES.some((c) => c.name === k)).toBe(true);
});

it('knows which places you can only fly to', () => {
  expect(['Ishigaki', 'Okinawa', 'Kagoshima', 'Sapporo', 'Kyoto', 'Somewhere'].map(isFarIsland)).toEqual([true, true, false, false, false, false]);
});
