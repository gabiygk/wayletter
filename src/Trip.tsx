import { useState, type CSSProperties } from 'react';
import { CITIES, cityOf, sceneOf } from '../shared/catalog';
import { isFor, whose, type Booking, type Person, type Stop, type Trip } from '../shared/model';
import { findPlace, type Store } from './api';
import { Scene } from './Scene';
import city from './scenes/city.svg?raw';
import { artOf, StickerRound } from './art';
import type { Blank } from './BookingForm';
import { count, dated, dateOf, dayNum, longDay, month, monthDay, nights, timeOf, weekday } from './dates';
import { nightsOf, plansOf, renameOps, timeline, type Plan, type Row } from './timeline';
import coast from './scenes/coast.svg?raw';
import festival from './scenes/festival.svg?raw';
import harbor from './scenes/harbor.svg?raw';
import lake from './scenes/lake.svg?raw';
import snow from './scenes/snow.svg?raw';
import hero from './scenes/hero.svg?raw';
import mountain from './scenes/mountain.svg?raw';
import night from './scenes/night.svg?raw';
import notrain from './scenes/notrain.svg?raw';
import temple from './scenes/temple.svg?raw';
import train from './scenes/train.svg?raw';

const arrival = (b: Booking) => (!b.end ? '' : `${timeOf(b.end)}${dateOf(b.end) !== dateOf(b.start) ? ` on ${longDay(b.end)}` : ''}`.trim());

type Props = {
  trip: Trip; me: Person; store: Store; notMe: () => void;
  openBooking: (b: Booking | 'new' | Blank) => void; openPlaces: (city: string, day?: string | null) => void; openSettings: () => void;
};

/** Cities someone opened stay open while they look at other pages. */
const unfolded = new Set<string>();

export function TripScreen({ trip: all, me, store, notMe, openBooking, openPlaces, openSettings }: Props) {
  const [everyone, setEveryone] = useState(false);
  const other: Person = me === 'a' ? 'b' : 'a';
  const theirs = all.bookings.filter((b) => !isFor(b, me));
  const trip = everyone ? all : { ...all, bookings: all.bookings.filter((b) => isFor(b, me)) };
  const name = (b: Booking) => { const w = whose(b); return everyone && w !== 'both' ? `${all.people[w]}, ` : ''; };
  const rows = timeline(trip).map((x) => (x.kind === 'leg' ? { ...x, label: name(x.leg) + x.label } : x));
  const cities = new Set(trip.stops.map((s) => s.city)).size;
  const first = trip.stops[0]?.start;
  const last = trip.stops.reduce((m, s) => (s.end > m ? s.end : m), first ?? '');
  const flights = trip.bookings.filter((b) => b.type === 'flight');
  const openRow = rows[0]?.kind === 'leg' && rows[0].leg.type === 'flight' ? rows[0] : null;

  return (
    <main>
      <section className="hero">
        <div className="wrap">
          <h1>{trip.title}</h1>
          {first && <p className="tally">{count(nights(first, last) + 1, 'day')}, {count(cities, 'city', 'cities')}, two of us</p>}
        </div>
        <Scene svg={hero} />
      </section>
      {(openRow || flights.length === 0) && (
        <section className="ink">
          <div className="wrap">
            {openRow ? <Flight row={openRow} open={openBooking} /> : flights.length === 0 && <div><b className="gold">Flights</b><h2 className="mid">No flights yet</h2><p>Connect your Gmail on the Mail page, or add it yourself.</p></div>}
          </div>
        </section>
      )}
      {rows.map((r) => r === openRow ? null : <RowView key={r.key} row={r} trip={trip} store={store} open={openBooking} openPlaces={openPlaces} />)}
      <section className="ink end">
        <div className="wrap row">
          <button className="pill yellow" onClick={() => openBooking('new')}>Add a booking</button>
          <button className="link" onClick={openSettings}>Change cities or dates</button>
          {theirs.length > 0 && <button className="link" onClick={() => setEveryone(!everyone)}>{everyone ? `Hide ${all.people[other]}'s own flights` : `Show ${all.people[other]}'s flights too`}</button>}
          <button className="link" onClick={notMe}>Not {all.people[me]}?</button>
        </div>
      </section>
    </main>
  );
}

type StopProps = { trip: Trip; store: Store; open: Props['openBooking']; openPlaces: Props['openPlaces'] };

function RowView({ row, ...rest }: { row: Row } & StopProps) {
  const { open } = rest;
  if (row.kind === 'stop') return <StopView stop={row.stop} stays={row.stays} again={row.again} {...rest} />;
  if (row.kind === 'gap') {
    const q = new URLSearchParams({ api: '1', origin: `${row.from} Station, Japan`, destination: `${row.to} Station, Japan`, travelmode: 'transit' });
    return (
      <section className="rail">
        <div className="wrap"><b>{dated(row.day)}</b><h2>No train yet!</h2><p>{row.from} to {row.to} still needs booking. <a href={`https://www.google.com/maps/dir/?${q}`} target="_blank" rel="noreferrer">See train times</a></p></div>
        <Scene svg={notrain} className="low" />
      </section>
    );
  }
  const b = row.leg;
  if (b.type === 'flight') return <section className="ink"><div className="wrap"><Flight row={row} open={open} /></div></section>;
  const times = [timeOf(b.start), arrival(b)].filter(Boolean).join(' to ');
  return (
    <section className={b.type === 'train' ? 'rail' : 'rail plain'}>
      <button className="wrap open" onClick={() => open(b)}>
        <b>{row.label.replace(/Train$/, b.title || 'Train')}, {dated(b.start)}</b>
        <h2>{b.type === 'train' ? times || `${b.from} to ${b.to}` : b.title}</h2>
        <p>{[b.from && b.to ? `${b.from} to ${b.to}` : b.to, b.type !== 'train' && times, b.details].filter(Boolean).join(', ')}</p>
      </button>
      {b.type === 'train' && <Scene svg={train} className="low" />}
    </section>
  );
}

const Flight = ({ row, open }: { row: Extract<Row, { kind: 'leg' }>; open: Props['openBooking'] }) => {
  const b = row.leg;
  return (
    <button className="flight open" onClick={() => open(b)}>
      <b className="gold">{row.label}, {dated(b.start)}</b>
      <span className="codes d"><span>{b.from || '?'}</span><i /><span>{b.to || '?'}</span></span>
      <span className="times"><b>{timeOf(b.start)}</b><b>{arrival(b)}</b></span>
      <span>{[b.title, b.details || 'no seats yet', b.ref].filter(Boolean).join(', ')}</span>
    </button>
  );
};

const SCENES = { city, mountain, temple, night, snow, coast, lake, harbor, festival };

function StopView({ stop, stays, again, trip, store, open, openPlaces }: { stop: Stop; stays: Booking[]; again: boolean } & StopProps) {
  const scene = sceneOf(stop.city, stop);
  const look = again ? 'night' : scene;
  const n = nights(stop.start, stop.end);
  const plans = plansOf(trip, stop);
  const beds = nightsOf(stop, stays);
  // One place for the whole visit: the dates are already under the city's name.
  const whole = beds.every((x) => x.from === stop.start && x.to === stop.end);
  const [wide, setWide] = useState(unfolded.has(stop.id));
  const fold = () => { if (wide) unfolded.delete(stop.id); else unfolded.add(stop.id); setWide(!wide); };
  return (
    <section className={`stop ${look}`}>
      {look === 'city' && <span className="kanji d" lang="ja" aria-hidden="true">{cityOf(stop.city)?.kanji ?? '日本'}</span>}
      <div className="wrap">
        <Name stop={stop} again={again} pen={wide} trip={trip} store={store} />
        <p className="dates">{n ? `${monthDay(stop.start)} to ${monthDay(stop.end)}, ${count(n, 'night')}` : dated(stop.start)}</p>
        <button className="pill go fold" aria-expanded={wide} aria-label={`${wide ? 'Close' : 'Open'} ${stop.city}`} onClick={fold}>{wide ? 'Close' : 'Open'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg></button>
        {wide && <div className="inside">
        {n > 0 && <ol className={whole ? 'nights whole' : 'nights'}>{beds.map((x) => (
          <li key={x.stay?.id ?? x.from} className={x.stay ? '' : 'none'}>
            <button className="open" onClick={() => open(x.stay ?? { blank: true, start: x.from, end: x.to, to: stop.city })}>
              {!whole && <span className="when"><b>{monthDay(x.from)} to {monthDay(x.to)}</b><small>{count(nights(x.from, x.to), 'night')}</small></span>}
              {x.stay
                ? <span><span className="d">{x.stay.title}</span><span>{[timeOf(x.stay.start) && `Check in from ${timeOf(x.stay.start)}`, x.stay.details.replace(/(^|, *)\d+ nights?\b/gi, '').replace(/^, */, ''), x.stay.address || x.stay.to].filter(Boolean).join(', ')}</span></span>
                : <span><span className="d">Nowhere to sleep yet</span><span className="link">Add a place to stay</span></span>}
            </button>
          </li>
        ))}</ol>}
        {plans.length > 0 && <Plans plans={plans} />}
        <button className="pill go" onClick={() => openPlaces(stop.city, stop.start)}>{plans.length ? 'Pick more places' : 'Pick places'}</button>
        </div>}
      </div>
      <Scene svg={SCENES[look]} />
    </section>
  );
}

const Plans = ({ plans }: { plans: Plan[] }) => (
  <ul className="plans" aria-label="Places you picked">{plans.map(({ day, places }) => (
    <li key={day ?? 'any'}>
        <span className="chip">{day ? <><small>{weekday(day)}</small><span className="d">{dayNum(day)}</span><small>{month(day).slice(0, 3)}</small></> : <span className="d any">Any day</span>}</span>
        <span className="picks">{places.map((p) => <span key={p.id}><StickerRound art={artOf(p)} name={p.name} size={62} /><b>{p.name}</b></span>)}</span>
    </li>
  ))}</ul>
);

/** The city's name, with a pencil to change it. */
function Name({ stop, again, pen, trip, store }: { stop: Stop; again: boolean; pen: boolean; trip: Trip; store: Store }) {
  const [draft, setDraft] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const city = draft?.trim() ?? '';
    if (!city || city === stop.city) return setDraft(null);
    setBusy(true);
    const at = cityOf(city) ?? (await findPlace(`${city}, Japan`));
    setBusy(false);
    setDraft(null);
    store.edit(renameOps(trip, stop, city, at));
  };
  if (draft !== null) return (
    <form className="rename" onSubmit={(e) => { e.preventDefault(); save(); }} onKeyDown={(e) => { if (e.key === 'Escape') setDraft(null); }}>
      <label>New name<input autoFocus required maxLength={60} list="places-known" value={draft} onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value)} /></label>
      <datalist id="places-known">{CITIES.map((c) => <option key={c.name} value={c.name} />)}</datalist>
      <div className="row"><button className="pill go" disabled={busy}>{busy ? 'Saving...' : 'Save'}</button><button type="button" className="link" onClick={() => setDraft(null)}>Never mind</button></div>
    </form>
  );
  return (
    <div className="name">
      <h2 style={{ '--n': Math.max(...`${stop.city}${again ? ' again' : ''}`.split(/[\s-]+/).map((w) => w.length)) } as CSSProperties}>{stop.city}{again ? ' again' : ''}</h2>
      {pen && <button className="pen" aria-label={`Rename ${stop.city}`} onClick={() => setDraft(stop.city)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1.200-5.200L15.500 4.500l4 4L8.200 19.800zM17 3l1.200-1.200q1-1 2 0l2 2q1 1 0 2L21 7z" fill="currentColor" /></svg></button>}
    </div>
  );
}
