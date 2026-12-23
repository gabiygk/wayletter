import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { feltIn, flightIsNear, flightNumber, readFlight, readQuakes, readTsunami, trainStatusPage, waitFor, type RawQuake } from '../shared/live';
import type { Booking } from '../shared/model';
import { AlertCard, FlightLive, TrainLive, isSoon } from '../src/Live';

const booking = (x: Partial<Booking>): Booking => ({ id: 'f', type: 'flight', title: 'United UA837', from: 'SFO', to: 'NRT', start: '2026-12-21T10:00', end: null, details: '', address: '', ref: '', price: null, currency: 'USD', by: 'a', ...x });
const at = (s: string) => Date.parse(s);

it('finds the flight number however the booking writes it', () => {
  const n = (title: string, details = '') => flightNumber({ title, details });
  expect([n('United UA 837'), n('United 837'), n('UA0837'), n('ZIPAIR ZG21'), n('Starflyer 7G 21'), n('ANA', 'NH 107, seat 34A')]).toEqual(['UA837', 'UA837', 'UA837', 'ZG21', '7G21', 'NH107']);
  expect([n('United'), n('United', 'Seats 34A and 34B'), n('ANA', 'Car 7, seats 12D and 12E')]).toEqual(['', '', '']);
});
it('only looks up flights that are close, more often as they get closer', () => {
  expect(flightIsNear(booking({}), at('2026-12-20T18:00:00Z'))).toBe(true);
  expect(flightIsNear(booking({}), at('2026-12-15T18:00:00Z'))).toBe(false);
  expect(flightIsNear(booking({ type: 'train' }), at('2026-12-21T10:00:00Z'))).toBe(false);
  const f = readFlight(RAW, 'UA837', 'SFO', '')!;
  const waits = ['2026-12-19T18:00Z', '2026-12-21T06:00Z', '2026-12-21T16:00Z'].map((t) => waitFor(f, at(t)));
  expect(waits).toEqual([...waits].sort((a, b) => b - a));
  expect(waitFor({ ...f, status: 'Arrived' }, at('2026-12-22T06:00Z'))).toBeGreaterThan(waits[1]);
});

const RAW = [
  { status: 'Expected', departure: { airport: { iata: 'EWR' }, gate: 'C1', scheduledTime: { utc: '2026-12-21 12:00Z', local: '2026-12-21 07:00-05:00' } }, arrival: {} },
  { status: 'Delayed', departure: { airport: { iata: 'SFO' }, terminal: 'I', gate: 'G92', scheduledTime: { utc: '2026-12-21 18:00Z', local: '2026-12-21 10:00-08:00' }, revisedTime: { utc: '2026-12-21 18:45Z', local: '2026-12-21 10:45-08:00' } }, arrival: { scheduledTime: { utc: '2026-12-22T05:00Z', local: '2026-12-22T14:00+09:00' }, terminal: '1' } },
];
it('shows the gate for the leg that leaves from our airport', () => {
  const flight = readFlight(RAW, 'UA837', 'sfo', '2026-12-21T17:00:00Z')!;
  const html = renderToStaticMarkup(<FlightLive now={{ state: 'ok', flight }} clock={at('2026-12-21T17:05:00Z')} />);
  for (const s of ['G92', 'Delayed', 'Was 10:00, now 10:45', '5 minutes ago']) expect(html).toContain(s);
  expect(readFlight(RAW, 'UA837', 'LAX', '')).toBeNull();
});
it('says so when the gate is not out yet, instead of leaving a blank', () => {
  const flight = readFlight([{ status: 'Expected', departure: { airport: { iata: 'SFO' } }, arrival: {} }], 'UA837', 'SFO', '2026-12-21T17:00:00Z')!;
  expect(renderToStaticMarkup(<FlightLive now={{ state: 'ok', flight }} />)).toContain('Not yet');
});

const quake = (x: Partial<RawQuake>): RawQuake => ({ ctt: '20261218221006', eid: 'q1', ttl: '震源・震度情報', ift: '発表', at: '2026-12-18T21:55:00+09:00', en_anm: 'Off the east Coast of Hokkaido', mag: '7.2', maxi: '5+', int: [{ code: '01', maxi: '5+' }, { code: '04', maxi: '3' }], ...x });
it('keeps strong quakes for a week, medium ones for a day, and skips small ones', () => {
  const day = (n: number) => at('2026-12-18T21:55:00+09:00') + n * 864e5;
  expect([readQuakes([quake({})], day(5)).length, readQuakes([quake({})], day(8)).length]).toEqual([1, 0]);
  expect([readQuakes([quake({ maxi: '4' })], day(.5)).length, readQuakes([quake({ maxi: '4' })], day(2)).length, readQuakes([quake({ maxi: '3' })], day(0)).length]).toEqual([1, 0, 0]);
  expect(readQuakes([quake({})], day(.5))[0].urgent && !readQuakes([quake({})], day(5))[0].urgent).toBe(true);
});
it('joins several reports about one quake, and drops one that was taken back', () => {
  const now = at('2026-12-18T22:30:00+09:00');
  const flash = quake({ ctt: '20261218215700', ttl: '震度速報', en_anm: '', mag: '' });
  expect(readQuakes([flash, quake({})], now).map((a) => a.title)).toEqual(['Earthquake, off the east coast of Hokkaido']);
  expect(readQuakes([flash], now)[0].title).toContain('still being confirmed');
  expect(readQuakes([quake({}), quake({ ctt: '20261218230000', ift: '取消' })], now)).toEqual([]);
});
it('says how it felt where they are going, and never guesses', () => {
  const [a] = readQuakes([quake({})], at('2026-12-19T00:00:00+09:00'));
  expect(feltIn(a, ['Sendai', 'Tokyo', 'Somewhere'])).toEqual([{ place: 'Miyagi', scale: '3' }, { place: 'Tokyo', scale: '' }]);
  expect(renderToStaticMarkup(<AlertCard a={a} stops={[{ id: 's', city: 'Sendai', start: '2026-12-22', end: '2026-12-24', lat: null, lng: null }]} />)).toContain('Miyagi 3');
});
it('shows a tsunami warning until it is lifted, but not a slight change forecast', () => {
  const t = (kind: string, ctt = '1') => ({ ctt, eid: 't', ift: '発表', at: '2026-12-18T21:55:00+09:00', kind: [{ kind }] });
  const now = at('2026-12-18T22:00:00+09:00');
  const titles = (...l: ReturnType<typeof t>[]) => readTsunami(l, now).map((a) => a.title);
  expect([titles(t('大津波警報')), titles(t('津波警報')), titles(t('津波注意報'))]).toEqual([['Major tsunami warning'], ['Tsunami warning'], ['Tsunami advisory']]);
  expect([titles(t('津波予報（若干の海面変動）')), titles(t('津波警報'), t('津波警報解除', '2'))]).toEqual([[], []]);
});
it('links to the right railway the day before and the day of the train', () => {
  const train = booking({ type: 'train', title: 'Yamabiko 51', start: '2026-12-23T10:20' });
  expect([trainStatusPage(train)?.by, trainStatusPage({ ...train, title: 'Nozomi 9' })?.by, trainStatusPage({ ...train, title: 'Bus' })]).toEqual(['JR East', 'JR Central', null]);
  const html = (now: string) => renderToStaticMarkup(<TrainLive train={train} now={at(now)} />);
  expect([!!html('2026-12-22T16:00:00Z'), !!html('2026-12-21T16:00:00Z'), !!html('2026-12-20T10:00:00Z'), !!html('2026-12-23T16:00:00Z')]).toEqual([true, true, false, false]);
});

it('spends one look-up for two phones, and keeps the last gate when the service is down', async () => {
  const saved = new Map<string, unknown>();
  vi.doMock('@netlify/blobs', () => ({ getStore: () => ({ get: async (k: string) => structuredClone(saved.get(k) ?? null), setJSON: async (k: string, v: unknown) => { saved.set(k, structuredClone(v)); } }) }));
  const ask = vi.fn(async () => Response.json(RAW) as Response);
  vi.stubGlobal('fetch', ask); vi.stubEnv('FLIGHT_API_KEY', 'test');
  const { readFlights } = await import('../netlify/lib/live');
  const now = at('2026-12-21T17:00:00Z');
  await readFlights([booking({})], now);
  expect((await readFlights([booking({ id: 'g' })], now + 6e4)).g).toMatchObject({ state: 'ok', flight: { dep: { gate: 'G92' } } });
  expect(ask).toHaveBeenCalledTimes(1);
  ask.mockResolvedValue(new Response('', { status: 503 }));
  vi.spyOn(console, 'error').mockImplementation(() => {});
  expect((await readFlights([booking({})], now + 12e5)).f).toMatchObject({ state: 'ok', flight: { dep: { gate: 'G92' } } });
  expect(ask).toHaveBeenCalledTimes(2);
  expect((await readFlights([booking({ title: 'United' })], now)).f.state).toBe('no-number');
  vi.unstubAllGlobals(); vi.unstubAllEnvs();
});
it('offers a look-up instead of a gate when no flight service is set up', () => {
  expect(renderToStaticMarkup(<FlightLive now={{ state: 'no-key' }} number="UA837" />)).toContain('UA837+flight+status');
});

it('only follows the news from a week before the trip', () => {
  const trip = { stops: [{ id: 's', city: 'Tokyo', start: '2027-05-08', end: '2027-05-12', lat: null, lng: null }], bookings: [] };
  expect(['2027-04-30', '2027-05-01', '2027-05-13', '2027-05-14'].map((d) => isSoon(trip, d))).toEqual([false, true, true, false]);
  expect(isSoon({ stops: [], bookings: [] })).toBe(false);
});
