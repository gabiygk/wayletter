import type { Booking, Op, Place, Stop, Trip } from '../shared/model';
import { addDays, dateOf, nights, range } from './dates';

export type Row =
  | { kind: 'stop'; key: string; stop: Stop; stays: Booking[]; again: boolean }
  | { kind: 'leg'; key: string; leg: Booking; label: string }
  | { kind: 'gap'; key: string; from: string; to: string; day: string };

const overlaps = (b: Booking, s: Stop) => {
  const [from, to] = [dateOf(b.start), dateOf(b.end ?? b.start)];
  return to > from ? from < s.end && to > s.start : from >= s.start && from < s.end;
};
const like = (a: string, b: string) => !!a && !!b && (a.toLowerCase().includes(b.toLowerCase()) || b.toLowerCase().includes(a.toLowerCase()));

/** The stop a hotel belongs to: right dates, and the right city if the hotel names one of ours. */
export function stopFor(stay: Booking, stops: Stop[]): Stop | undefined {
  const fits = stops.filter((s) => overlaps(stay, s));
  return fits.find((s) => like(stay.to, s.city)) ?? (stay.to && stops.some((s) => like(stay.to, s.city)) ? undefined : fits[0]);
}

/** Puts stops, flights and trains into one line, and points out rides nobody has booked. */
export function timeline(trip: Trip): Row[] {
  const stops = [...trip.stops].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  // A ride with no time yet goes after the ones that day that have one: it's usually the connection.
  const order = (b: Booking) => (b.start.length > 10 ? b.start : `${b.start}T99`);
  const legs = trip.bookings.filter((b) => b.type !== 'stay').sort((a, b) => order(a).localeCompare(order(b)));
  // Flying east over the date line, you land before you left. Go by where each flight starts, not only by the clock.
  for (let n = 0; n < legs.length; n++) for (let i = 0; i + 1 < legs.length; i++) {
    const [x, y] = [legs[i], legs[i + 1]];
    if (x.type === 'flight' && y.type === 'flight' && dateOf(x.start) === dateOf(y.start) && !!x.from && x.from === y.to && x.to !== y.from) [legs[i], legs[i + 1]] = [y, x];
  }
  const loose = trip.bookings.filter((b) => b.type === 'stay' && !stopFor(b, stops));
  const rows: Row[] = [];
  const seen = new Set<string>();
  let li = 0;
  const pushLegs = (until: (b: Booking) => boolean, label: (b: Booking) => string) => {
    while (li < legs.length && until(legs[li])) { const leg = legs[li++]; rows.push({ kind: 'leg', key: leg.id, leg, label: label(leg) }); }
  };
  const named = (b: Booking) => (b.type === 'flight' ? 'Flight' : b.type === 'train' ? 'Train' : 'Booked');

  stops.forEach((stop, n) => {
    const prev = stops[n - 1];
    pushLegs((b) => dateOf(b.start) <= stop.start, (b) => (n === 0 && b.type === 'flight' ? 'Fly out' : named(b)));
    const rode = prev && legs.some((b) => (b.type !== 'other' || b.to) && dateOf(b.start) <= stop.start && dateOf(b.start) >= (prev.end < stop.start ? prev.end : stop.start));
    if (prev && !like(prev.city, stop.city) && !rode) rows.push({ kind: 'gap', key: `gap-${stop.id}`, from: prev.city, to: stop.city, day: stop.start });
    rows.push({ kind: 'stop', key: stop.id, stop, again: seen.has(stop.city.toLowerCase()), stays: trip.bookings.filter((b) => b.type === 'stay' && stopFor(b, stops)?.id === stop.id).sort((a, b) => a.start.localeCompare(b.start)) });
    seen.add(stop.city.toLowerCase());
  });
  pushLegs(() => true, (b) => (b.type === 'flight' && stops.length > 0 ? 'Fly home' : named(b)));
  for (const b of loose) rows.push({ kind: 'leg', key: b.id, leg: b, label: 'Sleeping at' });
  return rows;
}

export type Night = { from: string; to: string; stay: Booking | null };
/** Who sleeps where, in order, with the nights nobody has booked yet in between. */
export function nightsOf(stop: Stop, stays: Booking[]): Night[] {
  const out: Night[] = [];
  let at = stop.start;
  for (const stay of [...stays].sort((a, b) => a.start.localeCompare(b.start))) {
    const from = dateOf(stay.start), to = stay.end && dateOf(stay.end) > from ? dateOf(stay.end) : addDays(from, 1);
    if (from > at) out.push({ from: at, to: from < stop.end ? from : stop.end, stay: null });
    out.push({ from, to, stay });
    if (to > at) at = to;
  }
  if (at < stop.end) out.push({ from: at, to: stop.end, stay: null });
  return out;
}

/** Nights booked one after another at the same hotel, as one stay. */
export type Bed = Night & { parts: Night[] };
export function bedsOf(stop: Stop, stays: Booking[]): Bed[] {
  const plain = (n: Night) => n.stay?.title.trim().toLowerCase();
  return nightsOf(stop, stays).reduce<Bed[]>((out, n) => {
    const last = out.at(-1);
    if (last && plain(n) && plain(n) === plain(last) && n.from === last.to) return [...out.slice(0, -1), { ...last, to: n.to, parts: [...last.parts, n] }];
    return [...out, { ...n, parts: [n] }];
  }, []);
}

/** Who you're staying with on a date. On a day you check out with nothing new booked, that's still the old hotel. */
export function hotelsOn(trip: Trip, date: string | null): Booking[] {
  if (!date) return [];
  const stays = trip.bookings.filter((b) => b.type === 'stay');
  const until = (b: Booking) => (b.end && dateOf(b.end) > dateOf(b.start) ? dateOf(b.end) : addDays(dateOf(b.start), 1));
  const tonight = stays.filter((b) => dateOf(b.start) <= date && date < until(b));
  return tonight.length ? tonight : stays.filter((b) => until(b) === date);
}

type Dates = { start: string; end: string };
/** Swaps card i with the one after it. The two keep their number of nights and share the same stretch of days, so nothing else moves. */
export function swapStops<T extends Dates>(list: T[], i: number): T[] {
  const a = list[i], b = list[i + 1];
  if (!a || !b) return list;
  let [first, second] = [b, a];
  if (a.start && a.end) {
    const full = !!b.start && !!b.end;
    first = { ...b, start: a.start, end: full ? addDays(a.start, nights(b.start, b.end)) : '' };
    if (full) second = { ...a, start: addDays(b.end, -nights(a.start, a.end)), end: b.end };
  }
  return list.map((x, n) => (n === i ? first : n === i + 1 ? second : x));
}

export type Plan = { day: string | null; places: Place[] };
/** The stickers that belong to one stop, by day, then the ones without a day. */
export function plansOf(trip: Trip, stop: Stop): Plan[] {
  const stops = [...trip.stops].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const mine = (p: Place) => {
    const on = p.day && (stops.filter((s) => s.start <= p.day!).at(-1) ?? stops[0]);
    return on ? on.id === stop.id : stops.find((s) => same(s.city, p.city))?.id === stop.id;
  };
  const places = trip.places.filter(mine);
  const days = [...new Set(places.map((p) => p.day))].sort((a, b) => (a ?? '9').localeCompare(b ?? '9'));
  return days.map((day) => ({ day, places: places.filter((p) => p.day === day) }));
}

/** Giving a stop a new name takes its stickers along. */
export function renameOps(trip: Trip, stop: Stop, city: string, at: { lat: number | null; lng: number | null } | null): Op[] {
  const mine = plansOf(trip, stop).flatMap((p) => p.places);
  return [
    { op: 'stop', item: { ...stop, city, lat: at?.lat ?? null, lng: at?.lng ?? null } },
    ...mine.slice(0, 59).map((p): Op => ({ op: 'place', item: { ...p, city } })),
  ];
}

export type Day = { date: string | null; city: string };
/** One entry per date, then an "any time" for each city. */
export function tripDays(stops: Stop[]): Day[] {
  if (!stops.length) return [];
  const sorted = [...stops].sort((a, b) => a.start.localeCompare(b.start));
  const last = sorted.reduce((m, s) => (s.end > m ? s.end : m), sorted[0].end);
  const days: Day[] = range(sorted[0].start, last).map((date) => ({ date, city: sorted.filter((s) => s.start <= date).at(-1)!.city }));
  return [...days, ...[...new Set(sorted.map((s) => s.city))].map((city) => ({ date: null, city }))];
}
