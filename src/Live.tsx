import { useEffect, useState } from 'react';
import { feltIn, scaleWords, trainStatusPage, type Alert, type FlightState, type Live } from '../shared/live';
import type { Booking, Stop, Trip } from '../shared/model';
import type { LiveNow } from '../shared/account';
import { ask as server, here } from './api';
import { addDays, dated, dateOf, timeOf } from './dates';

/** Asks once a minute while the page is on screen. `late` means the last try failed, so what's shown may be old. */
export function useLive(on = true): { live: Live | null; late: boolean } {
  const [got, setGot] = useState<{ live: Live | null; late: boolean }>({ live: null, late: false });
  useEffect(() => {
    if (here.example || !on) return;
    let showing = true;
    const ask = () => {
      if (document.visibilityState !== 'visible') return;
      server<LiveNow>({ do: 'live', trip: here.trip }).then(
        (live) => { if (showing) setGot((g) => ({ live: { ...live, alerts: live.alerts ?? g.live?.alerts ?? null }, late: !live.alerts })); },
        () => { if (showing) setGot((g) => ({ ...g, late: true })); },
      );
    };
    ask();
    const t = setInterval(ask, 60_000);
    document.addEventListener('visibilitychange', ask);
    return () => { showing = false; clearInterval(t); document.removeEventListener('visibilitychange', ask); };
  }, [on]);
  return on ? got : { live: null, late: false };
}

/** From a week before the trip until the day after. News about Japan doesn't matter to you before that. */
export function isSoon(trip: Pick<Trip, 'stops' | 'bookings'>, today = new Date().toLocaleDateString('en-CA')): boolean {
  const days = [...trip.stops.flatMap((s) => [s.start, s.end]), ...trip.bookings.flatMap((b) => [dateOf(b.start), dateOf(b.end ?? b.start)])].sort();
  return days.length > 0 && today >= addDays(days[0], -7) && today <= addDays(days.at(-1)!, 1);
}

const HIDDEN = 'hidden-alerts';
const readHidden = (): string[] => { try { return JSON.parse(localStorage.getItem(HIDDEN) ?? '[]'); } catch { return []; } };

/** Quake and tsunami news. A tsunami can't be hidden. */
export function Alerts({ live, late, stops }: { live: Live | null; late: boolean; stops: Stop[] }) {
  const [hidden, setHidden] = useState(readHidden);
  const hide = (id: string) => { const next = [...hidden, id].slice(-50); setHidden(next); try { localStorage.setItem(HIDDEN, JSON.stringify(next)); } catch { /* private window */ } };
  const show = (live?.alerts ?? []).filter((a) => a.kind === 'tsunami' || !hidden.includes(a.id)).slice(0, 4);
  if (!show.length && !late) return null;
  return (
    <section className="alerts" aria-label="Alerts in Japan">
      {show.map((a) => <AlertCard key={a.id} a={a} stops={stops} hide={a.kind === 'tsunami' ? undefined : () => hide(a.id)} />)}
      {late && <div className="wrap late"><p>Couldn't check for earthquake news just now. <a href="https://www.jma.go.jp/bosai/map.html#lang=en&contents=earthquake_map" target="_blank" rel="noreferrer">See the official map</a></p></div>}
    </section>
  );
}

export function AlertCard({ a, stops, hide }: { a: Alert; stops: Stop[]; hide?: () => void }) {
  const felt = a.kind === 'quake' ? feltIn(a, stops.map((s) => s.city)) : [];
  return (
    <article className={a.urgent ? 'alert urgent' : 'alert'} role={a.urgent ? 'alert' : undefined}>
      <div className="wrap">
        <b>{dated(a.at)}, {timeOf(a.at)} in Japan</b>
        <h2>{a.title}</h2>
        <p>{a.text}</p>
        {felt.length > 0 && <p>On your route: {felt.map((f) => `${f.place} ${f.scale ? scaleWords(f.scale) : 'not felt'}`).join(', ')}.</p>}
        <div className="row"><a className="link" href={a.link} target="_blank" rel="noreferrer">Official map</a>{hide && <button className="link" onClick={hide}>Hide</button>}</div>
      </div>
    </article>
  );
}

const STATUS: Record<string, string> = {
  CheckIn: 'Check-in is open', Boarding: 'Boarding now', GateClosed: 'Gate closed', Departed: 'In the air', EnRoute: 'In the air', Approaching: 'Landing soon', Arrived: 'Landed',
  Delayed: 'Delayed', Canceled: 'Cancelled', CanceledUncertain: 'May be cancelled', Diverted: 'Going to another airport',
};
const ago = (at: string, now: number) => { const m = Math.max(0, Math.round((now - Date.parse(at)) / 6e4)); return m < 2 ? 'just now' : m < 90 ? `${m} minutes ago` : `${Math.round(m / 60)} hours ago`; };

/** Gate and terminal under a flight, from two days before. */
export function FlightLive({ now: s, number = '', clock = Date.now() }: { now: FlightState | undefined; number?: string; clock?: number }) {
  if (!s) return null;
  // Without a flight service, a search still gets you to the gate in one tap.
  if (number && (s.state === 'no-key' || s.state === 'down')) return <p className="gate-link"><a className="pill yellow" href={`https://www.google.com/search?q=${number}+flight+status`} target="_blank" rel="noreferrer">Check the gate</a></p>;
  if (s.state !== 'ok') return <p className="gate-note">{{
    'no-number': 'Tap the flight and add its number, like UA837, to see the gate here.',
    'no-key': 'Tap the flight and add its number, like UA837, to look up the gate.',
    'not-found': "Can't find this flight yet. Check its number and date.",
    down: "Couldn't check the gate just now.",
  }[s.state]}</p>;
  const { flight: f } = s, { dep, arr } = f;
  const up = /^(Departed|EnRoute|Approaching|Arrived)$/.test(f.status);
  const moved = !!dep.planned && dep.now !== dep.planned;
  const word = STATUS[f.status] ?? (moved ? 'New time' : 'On time so far');
  const bits = up
    ? [['Terminal', arr.terminal], ['Gate', arr.gate], ['Bags', arr.belt], [f.status === 'Arrived' ? 'Landed' : 'Lands', arr.now]]
    : [['Terminal', dep.terminal], ['Gate', dep.gate], ['Check-in', dep.desk], ['Leaves', dep.now]];
  return (
    <div className="gate-now" aria-live="polite">
      <p><b className="d">{word}</b>{!up && moved && <span> Was {dep.planned}, now {dep.now}.</span>}</p>
      <dl>{bits.filter(([k, v]) => v || k === 'Gate').map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="d">{v || 'Not yet'}</dd></div>)}</dl>
      <small>{f.number}, {up ? 'where it lands' : 'where it leaves'}. Checked {ago(f.at, clock)}. Airport screens have the final word.</small>
    </div>
  );
}

const inJapan = (now: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo' }).format(now);
/** The day before and the day of a bullet train, a way to see if the line is running. */
export function TrainLive({ train, now = Date.now() }: { train: Booking; now?: number }) {
  const page = trainStatusPage(train), day = dateOf(train.start), today = inJapan(now);
  if (!page || (today !== day && today !== addDays(day, -1))) return null;
  return <p className="wrap running"><a className="pill ink" href={page.url} target="_blank" rel="noreferrer">Is it running?</a><small>Opens {page.by}'s live status page.</small></p>;
}
