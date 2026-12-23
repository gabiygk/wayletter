import { cityOf } from './catalog';
import type { Booking } from './model';

/** What's happening right now: gates for flights that are close, and quake or tsunami news from Japan's weather agency. */
export type FlightNow = {
  number: string; status: string; at: string;
  dep: Side & { desk: string }; arr: Side & { belt: string };
};
/** `planned` and `now` are "HH:MM" on that airport's clock. `utc` is for working out how soon it is. */
type Side = { terminal: string; gate: string; planned: string; now: string; utc: string };
export type FlightState = { state: 'ok'; flight: FlightNow } | { state: 'no-number' | 'no-key' | 'not-found' | 'down' };

export type Alert = {
  id: string; kind: 'quake' | 'tsunami' | 'advisory'; urgent: boolean;
  /** Japan time, "2026-12-18T21:55". */
  at: string; title: string; text: string;
  /** Strongest shaking by prefecture number, on Japan's 1 to 7 scale. */
  felt: Record<string, string>;
  link: string;
};
/** `alerts` is null when the agency couldn't be reached, which is not the same as no news. */
export type Live = { alerts: Alert[] | null; flights: Record<string, FlightState> };

const HOUR = 36e5;

// ---------- Flights ----------

const AIRLINES: [RegExp, string][] = [
  [/\bunited\b/i, 'UA'], [/\bdelta\b/i, 'DL'], [/\bamerican\b/i, 'AA'], [/\balaska\b/i, 'AS'], [/\bhawaiian\b/i, 'HA'], [/\bzip ?air\b/i, 'ZG'],
  [/\bana\b|all nippon/i, 'NH'], [/\bjal\b|japan air ?lines/i, 'JL'], [/\bpeach\b/i, 'MM'], [/\bjetstar japan\b/i, 'GK'], [/\bskymark\b/i, 'BC'],
  [/\bair ?do\b/i, 'HD'], [/\bsolaseed\b/i, '6J'], [/\bstar ?flyer\b/i, '7G'], [/\bair canada\b/i, 'AC'], [/\bjetblue\b/i, 'B6'], [/\bsouthwest\b/i, 'WN'],
];

/** "UA837" from "United UA 837" or "United 837". Empty when the booking never says. */
export function flightNumber(b: Pick<Booking, 'title' | 'details'>): string {
  const known = new Set(AIRLINES.map(([, code]) => code));
  const coded = (s: string, any: boolean) => [...s.matchAll(/\b([A-Z]{2}|[A-Z]\d|\d[A-Z]) ?0*([1-9]\d{0,3})\b/g)].find((m) => any || known.has(m[1]));
  const hit = coded(b.title, true) ?? coded(b.details, false);
  if (hit) return hit[1] + hit[2];
  const code = AIRLINES.find(([name]) => name.test(b.title))?.[1];
  const n = b.title.match(/\b0*([1-9]\d{0,3})\b/)?.[1] ?? b.details.match(/\bflight (?:no\.? ?|number |#)?0*([1-9]\d{0,3})\b/i)?.[1];
  return code && n ? code + n : '';
}

/** Bookings don't say which time zone they're in, so this leaves room for any of them. */
export function flightIsNear(b: Booking, now: number): boolean {
  if (b.type !== 'flight') return false;
  const leaves = Date.parse(`${b.start.length > 10 ? b.start : `${b.start}T12:00`}:00Z`);
  return leaves > now - 40 * HOUR && leaves < now + 48 * HOUR;
}

/** Each look-up uses up some of a monthly allowance, so look often only when the answer is likely to change. */
export function waitFor(f: FlightNow | null, now: number): number {
  if (!f) return 3 * HOUR;
  if (/^(Arrived|Canceled)$/.test(f.status)) return 12 * HOUR;
  const [dep, arr] = [Date.parse(f.dep.utc), Date.parse(f.arr.utc)];
  if (dep - now > 24 * HOUR) return 12 * HOUR;
  if (dep - now > 4 * HOUR) return HOUR;
  if (dep + HOUR / 2 > now || arr - now < HOUR) return HOUR / 6;
  return HOUR / 2;
}

type RawTime = { utc?: string; local?: string } | null | undefined;
type RawSide = { airport?: { iata?: string }; scheduledTime?: RawTime; revisedTime?: RawTime; predictedTime?: RawTime; terminal?: string; gate?: string; checkInDesk?: string; baggageBelt?: string };
export type RawFlight = { status?: string; departure?: RawSide; arrival?: RawSide };

const clock = (t: RawTime) => t?.local?.match(/[T ](\d{2}:\d{2})/)?.[1] ?? '';
const iso = (t: RawTime) => { const n = Date.parse((t?.utc ?? '').replace(' ', 'T')); return Number.isNaN(n) ? '' : new Date(n).toISOString(); };
const side = (s: RawSide | undefined): Side => ({
  terminal: s?.terminal?.replace(/^terminal /i, '') ?? '', gate: s?.gate ?? '',
  planned: clock(s?.scheduledTime), now: clock(s?.revisedTime) || clock(s?.scheduledTime), utc: iso(s?.revisedTime) || iso(s?.scheduledTime),
});

/** One flight number can cover several hops in a day, so pick the one that leaves from our airport. */
export function readFlight(list: RawFlight[], number: string, from: string, at: string): FlightNow | null {
  const code = from.trim().toUpperCase();
  const f = /^[A-Z]{3}$/.test(code) ? list.find((x) => x.departure?.airport?.iata === code) : list[0];
  if (!f) return null;
  return { number, status: f.status ?? 'Unknown', at, dep: { ...side(f.departure), desk: f.departure?.checkInDesk ?? '' }, arr: { ...side(f.arrival), belt: f.arrival?.baggageBelt ?? '' } };
}

// ---------- Trains ----------

/** JR has no open feed for bullet trains, so this only knows whose status page to open. */
export function trainStatusPage(b: Pick<Booking, 'type' | 'title' | 'details'>): { by: string; url: string } | null {
  if (b.type !== 'train') return null;
  const t = `${b.title} ${b.details}`;
  if (/yamabiko|hayabusa|hayate|nasuno|komachi|tsubasa|\btoki\b|tanigawa|kagayaki|hakutaka|asama/i.test(t)) return { by: 'JR East', url: 'https://traininfo.jreast.co.jp/train_info/e/shinkansen.aspx' };
  if (/nozomi|hikari|kodama/i.test(t)) return { by: 'JR Central', url: 'https://traininfo.jr-central.co.jp/shinkansen/sp/en/index.html' };
  return null;
}

// ---------- Japan Meteorological Agency ----------

export const PREFECTURES = ['', 'Hokkaido', 'Aomori', 'Iwate', 'Miyagi', 'Akita', 'Yamagata', 'Fukushima', 'Ibaraki', 'Tochigi', 'Gunma', 'Saitama', 'Chiba', 'Tokyo', 'Kanagawa', 'Niigata', 'Toyama', 'Ishikawa', 'Fukui', 'Yamanashi', 'Nagano', 'Gifu', 'Shizuoka', 'Aichi', 'Mie', 'Shiga', 'Kyoto', 'Osaka', 'Hyogo', 'Nara', 'Wakayama', 'Tottori', 'Shimane', 'Okayama', 'Hiroshima', 'Yamaguchi', 'Tokushima', 'Kagawa', 'Ehime', 'Kochi', 'Fukuoka', 'Saga', 'Nagasaki', 'Kumamoto', 'Oita', 'Miyazaki', 'Kagoshima', 'Okinawa'];
const CITY_PREFECTURE: Record<string, string> = {
  Tokyo: '13', Nagano: '20', Kyoto: '26', Osaka: '27', Nara: '29', Hiroshima: '34', Kanazawa: '17', Takayama: '21', Matsumoto: '20', Hakone: '14', Nikko: '09', Yokohama: '14', Sapporo: '01', Fukuoka: '40',
  Hakodate: '01', Otaru: '01', Furano: '01', Niseko: '01', Hokkaido: '01', Sendai: '04', Izu: '22', Atami: '22', Kamakura: '14', Okinawa: '47', Kawaguchiko: '19', Kobe: '28', Nagasaki: '42',
};
/** How hard it shook where they're going. Only for places we're sure about. */
export function feltIn(alert: Alert, cities: string[]): { place: string; scale: string }[] {
  const codes = new Set(cities.flatMap((c) => CITY_PREFECTURE[cityOf(c)?.name ?? ''] ?? []));
  return [...codes].map((c) => ({ place: PREFECTURES[+c], scale: alert.felt[c] ?? '' }));
}

export type RawQuake = { ctt: string; eid: string; ttl: string; ift: string; at: string; en_anm?: string; en_ttl?: string; mag?: string; maxi?: string; int?: { code: string; maxi: string }[] };
export type RawTsunami = { ctt: string; eid: string; ift: string; at: string; en_anm?: string; kind?: { kind: string }[] };

const SCALE = ['1', '2', '3', '4', '5-', '5+', '6-', '6+', '7'];
const rank = (s: string | undefined) => SCALE.indexOf(s ?? '');
export const scaleWords = (s: string) => s.replace('-', ' lower').replace('+', ' upper');
const MAP = 'https://www.jma.go.jp/bosai/map.html#lang=en&contents=';
/** The newest report on each event, leaving out ones the agency took back. */
const newest = <T extends { ctt: string; eid: string; ift: string }>(list: T[]) => {
  const by = new Map<string, T[]>();
  for (const x of [...list].sort((a, b) => b.ctt.localeCompare(a.ctt))) by.set(x.eid, [...(by.get(x.eid) ?? []), x]);
  return [...by.values()].filter(([x]) => x.ift !== '取消');
};
const japan = (at: string) => at.slice(0, 16);

/** Small quakes happen every day in Japan. This keeps the strong ones for a week, as the agency asks people to stay careful that long, and medium ones for a day. */
export function readQuakes(list: RawQuake[], now: number): Alert[] {
  return newest(list).flatMap((reports): Alert[] => {
    const last = reports[0], age = now - Date.parse(last.at);
    if (/注意情報|臨時情報/.test(last.ttl)) return age > 7 * 24 * HOUR ? [] : [{
      id: last.eid, kind: 'advisory', urgent: false, at: japan(last.at), felt: {}, link: `${MAP}earthquake_map`,
      title: /南海/.test(last.ttl) ? 'Nankai Trough earthquake advisory' : 'Hokkaido and Sanriku earthquake advisory',
      text: 'Officials say another large quake is more likely than usual for about a week. Travel can go on. Know your way out and keep your phone charged.',
    }];
    // The first flash has no location yet. A later one fills it in.
    const best = reports.find((r) => r.en_anm && r.int?.length) ?? reports.find((r) => r.int?.length);
    if (!best) return [];
    const strong = rank(best.maxi) >= rank('5-');
    if (rank(best.maxi) < rank('4') || age > (strong ? 7 * 24 : 24) * HOUR) return [];
    const mag = Number(best.mag) > 0 ? `Magnitude ${best.mag}. ` : '';
    return [{
      id: best.eid, kind: 'quake', urgent: strong && age < 24 * HOUR, at: japan(best.at), link: `${MAP}earthquake_map`,
      title: best.en_anm ? `Earthquake, ${best.en_anm.replace(/^Off the (east|west|south|north) Coast/i, (_, d: string) => `off the ${d.toLowerCase()} coast`).replace(/^Off the Coast/i, 'off the coast')}` : 'Earthquake, location still being confirmed',
      text: `${mag}Strongest shaking was ${scaleWords(best.maxi!)} on Japan's scale of 7.${strong && age < 24 * HOUR ? ' Trains often stop for checks after one this strong.' : ''}`,
      felt: Object.fromEntries((best.int ?? []).map((x) => [x.code, x.maxi])),
    }];
  });
}

/** Only real warnings and advisories. A "slight sea level change" forecast isn't one, and a lifted warning is over. */
export function readTsunami(list: RawTsunami[], now: number): Alert[] {
  return newest(list).flatMap(([x]): Alert[] => {
    const kinds = (x.kind ?? []).map((k) => k.kind).filter((k) => /警報|注意報/.test(k) && !/解除/.test(k));
    if (!kinds.length || now - Date.parse(x.at) > 3 * 24 * HOUR) return [];
    const level = kinds.some((k) => k.includes('大津波')) ? 'Major tsunami warning' : kinds.some((k) => k.includes('警報')) ? 'Tsunami warning' : 'Tsunami advisory';
    return [{
      id: `t${x.eid}`, kind: 'tsunami', urgent: true, at: japan(x.at), title: level, felt: {}, link: `${MAP}tsunami`,
      text: level === 'Tsunami advisory' ? 'Get out of the water and stay away from the shore. Check the map for which coasts.' : 'If you are near the coast or a river, go to high ground now. Check the map for which coasts.',
    }];
  });
}
