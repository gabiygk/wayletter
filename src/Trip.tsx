import { useState, type CSSProperties, type ReactNode } from 'react';
import { CITIES, cityOf, sceneOf, isFarIsland } from '../shared/catalog';
import type { Member } from '../shared/account';
import { isFor, ridersText, sheetsOf, type Booking, type Person, type Place, type Stop, type Trip } from '../shared/model';
import { findPlace, type Store } from './api';
import { Alerts, FlightLive, isSoon, TrainLive, useLive } from './Live';
import { flightNumber, type Live } from '../shared/live';
import { Notes } from './Notes';
import { lookOf } from './looks';
import { Scene } from './Scene';
import { SCENES } from './scenes';
import { Face } from './Who';
import { artOf, PEN, StickerRound } from './art';
import type { Blank } from './BookingForm';
import { count, dated, dateOf, dayNum, longDay, month, monthDay, nights, short, timeOf, weekday } from './dates';
import { bedsOf, plansOf, renameOps, timeline, tripDays, type Day, type Plan, type Row } from './timeline';
import night from './scenes/night.svg?raw';
import notrain from './scenes/notrain.svg?raw';
import train from './scenes/train.svg?raw';

const arrival = (b: Booking) => (!b.end ? '' : `${timeOf(b.end)}${dateOf(b.end) !== dateOf(b.start) ? ` on ${longDay(b.end)}` : ''}`.trim());

type Props = {
  trip: Trip; people: Member[]; me: Person; store: Store; openLook: () => void; openPeople: () => void;
  openBooking: (b: Booking | 'new' | Blank) => void; openPlaces: (city: string, day?: string | null) => void; openSettings: () => void;
};

/** Cities someone opened stay open while they look at other pages. */
const unfolded = new Set<string>();

export function TripScreen({ trip: all, people, me, store, openLook, openPeople, openBooking, openPlaces, openSettings }: Props) {
  const [everyone, setEveryone] = useState(false);
  const { live, late } = useLive(isSoon(all));
  // Anything urgent goes above the picture.
  const urgent = !!live?.alerts?.some((a) => a.urgent);
  const news = <Alerts live={live} late={late} stops={all.stops} />;
  const theirs = all.bookings.filter((b) => !isFor(b, me));
  const trip = everyone ? all : { ...all, bookings: all.bookings.filter((b) => isFor(b, me)) };
  const name = (b: Booking) => { const w = everyone && ridersText(b, all.people); return w ? `${w}, ` : ''; };
  const look = lookOf(all.look);
  const alone = people.length === 1;
  const rows = timeline(trip).map((x) => (x.kind === 'leg' ? { ...x, label: name(x.leg) + x.label } : x));
  const cities = new Set(trip.stops.map((s) => s.city)).size;
  const first = trip.stops[0]?.start;
  const last = trip.stops.reduce((m, s) => (s.end > m ? s.end : m), first ?? '');
  const flights = trip.bookings.filter((b) => b.type === 'flight');
  const openRow = rows[0]?.kind === 'leg' && rows[0].leg.type === 'flight' ? rows[0] : null;

  return (
    <main>
      {urgent && news}
      <section className="hero">
        <div className="wrap">
          <h1>{trip.title}</h1>
          {first && <p className="tally">{count(nights(first, last) + 1, 'day')}, {count(cities, 'city', 'cities')}, {look.tail(people.length)}</p>}
          <div className="crew">
            <button className="crew-in" onClick={openPeople} aria-label={`Invite people. ${people.length} on this trip`}><span className="stack">{people.slice(0, 5).map((p) => <Face key={p.id} face={p.face} size={40} />)}</span><b>{alone ? 'Invite someone' : 'Invite'}</b></button>
            <button className="crew-look" onClick={openLook}>Change look</button>
          </div>
        </div>
        <Scene svg={look.svg} />
      </section>
      {!urgent && news}
      {(openRow || flights.length === 0) && (
        <section className="ink">
          <div className="wrap">
            {openRow ? <Flight row={openRow} open={openBooking} live={live} /> : flights.length === 0 && <div><b className="gold">Flights</b><h2 className="mid">No flights yet</h2><p>Add yours and it shows up here.</p></div>}
          </div>
        </section>
      )}
      {rows.map((r) => r === openRow ? null : <RowView key={r.key} row={r} trip={trip} me={me} store={store} open={openBooking} openPlaces={openPlaces} live={live} />)}
      <section className="ink end">
        <div className="wrap row">
          <button className="pill yellow" onClick={() => openBooking('new')}>Add a booking</button>
          <button className="link" onClick={openSettings}>Change cities or dates</button>
          {theirs.length > 0 && <button className="link" onClick={() => setEveryone(!everyone)}>{everyone ? "Show only what I'm on" : "Show everyone's flights"}</button>}
        </div>
      </section>
    </main>
  );
}

type StopProps = { trip: Trip; me: Person; store: Store; open: Props['openBooking']; openPlaces: Props['openPlaces'] };

function RowView({ row, live, ...rest }: { row: Row; live: Live | null } & StopProps) {
  const { open } = rest;
  if (row.kind === 'stop') return <StopView stop={row.stop} stays={row.stays} again={row.again} {...rest} />;
  if (row.kind === 'gap') {
    if (isFarIsland(row.from) !== isFarIsland(row.to) || (isFarIsland(row.from) && row.from !== row.to)) return (
      <section className="ink"><div className="wrap"><b className="no-flight">{dated(row.day)}</b><h2>No flight yet!</h2><p>{row.from} to {row.to} still needs booking. <a href={`https://www.google.com/travel/flights?${new URLSearchParams({ q: `flights from ${row.from} to ${row.to} on ${row.day}` })}`} target="_blank" rel="noreferrer">See flights</a></p></div></section>
    );
    const q = new URLSearchParams({ api: '1', origin: `${row.from} Station, Japan`, destination: `${row.to} Station, Japan`, travelmode: 'transit' });
    return (
      <section className="rail">
        <div className="wrap"><b>{dated(row.day)}</b><h2>No train yet!</h2><p>{row.from} to {row.to} still needs booking. <a href={`https://www.google.com/maps/dir/?${q}`} target="_blank" rel="noreferrer">See train times</a></p></div>
        <Scene svg={notrain} className="low" />
      </section>
    );
  }
  const b = row.leg;
  if (b.type === 'flight') return <section className="ink"><div className="wrap"><Flight row={row} open={open} live={live} /></div></section>;
  const times = [timeOf(b.start), arrival(b)].filter(Boolean).join(' to ');
  return (
    <section className={b.type === 'train' ? 'rail' : 'rail plain'}>
      <button className="wrap open" onClick={() => open(b)}>
        <b>{row.label.replace(/Train$/, b.title || 'Train')}, {dated(b.start)}</b>
        <h2>{b.type === 'train' ? times || `${b.from} to ${b.to}` : b.title}</h2>
        <p>{[b.from && b.to ? `${b.from} to ${b.to}` : b.to, b.type !== 'train' && times, b.details].filter(Boolean).join(', ')}</p>
      </button>
      <TrainLive train={b} />
      {b.type === 'train' && <Scene svg={train} className="low" />}
    </section>
  );
}

const Flight = ({ row, open, live }: { row: Extract<Row, { kind: 'leg' }>; open: Props['openBooking']; live: Live | null }) => {
  const b = row.leg;
  return (
    <><button className="flight open" onClick={() => open(b)}>
      <b className="gold">{row.label}, {dated(b.start)}</b>
      <span className="codes d"><span>{b.from || '?'}</span><i /><span>{b.to || '?'}</span></span>
      <span className="times"><b>{timeOf(b.start)}</b><b>{arrival(b)}</b></span>
      <span>{[b.title, b.details || 'no seats yet', b.ref].filter(Boolean).join(', ')}</span>
    </button><FlightLive now={live?.flights[b.id]} number={flightNumber(b)} /></>
  );
};

function StopView({ stop, stays, again, trip, me, store, open, openPlaces }: { stop: Stop; stays: Booking[]; again: boolean } & StopProps) {
  const scene = sceneOf(stop.city, stop);
  const look = again ? 'night' : scene;
  const n = nights(stop.start, stop.end);
  const plans = plansOf(trip, stop);
  const beds = bedsOf(stop, stays);
  // One place for the whole visit: the dates are already under the city's name.
  const whole = beds.every((x) => x.from === stop.start && x.to === stop.end && x.parts.length === 1);
  const [wide, setWide] = useState(unfolded.has(stop.id));
  const fold = () => { (document.activeElement as HTMLElement | null)?.blur(); if (wide) unfolded.delete(stop.id); else unfolded.add(stop.id); setWide(!wide); };
  const pickMore = <button className="pill go" onClick={() => openPlaces(stop.city, stop.start)}>{plans.length ? 'Pick more places' : 'Pick places'}</button>;
  return (
    <section className={`stop ${look}`}>
      {look === 'city' && <span className="kanji d" lang="ja" aria-hidden="true">{cityOf(stop.city)?.kanji ?? '日本'}</span>}
      <div className="wrap">
        <div className={wide && plans.length ? 'halves' : undefined}>
          <div>
            <Name stop={stop} again={again} pen={wide} trip={trip} store={store} />
            <p className="dates">{n ? `${monthDay(stop.start)} to ${monthDay(stop.end)}, ${count(n, 'night')}` : dated(stop.start)}</p>
            <button className="pill go fold" aria-expanded={wide} aria-label={`${wide ? 'Close' : 'Open'} ${stop.city}`} onClick={fold}>{wide ? 'Close' : 'Open'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 9l7 7 7-7" /></svg></button>
            {wide && <div className="inside">
              {n > 0 && <ol className={whole ? 'nights whole' : 'nights'}>{beds.map((x) => {
                const when = !whole && <span className="when"><b>{monthDay(x.from)} to {monthDay(x.to)}</b><small>{count(nights(x.from, x.to), 'night')}</small></span>;
                return (
                  <li key={x.stay?.id ?? x.from} className={x.stay ? '' : 'none'}>
                    {x.stay && x.parts.length > 1
                      ? <div className="bed">{when}<span><span className="d">{x.stay.title}</span><span>{[timeOf(x.stay.start) && `Check in from ${timeOf(x.stay.start)}`, x.stay.address || x.stay.to].filter(Boolean).join(', ')}</span>
                          <details><summary>{count(x.parts.length, 'booking').replace(/^./, (c) => c.toUpperCase())}</summary>{x.parts.map((p) => p.stay && (
                            <button key={p.stay.id} className="open" onClick={() => open(p.stay!)}><b>{monthDay(p.from)} to {monthDay(p.to)}</b> {roomOf(p.stay)}</button>
                          ))}</details></span></div>
                      : <button className="open bed" onClick={() => open(x.stay ?? { blank: true, start: x.from, end: x.to, to: stop.city })}>
                          {when}
                          {x.stay
                            ? <span><span className="d">{x.stay.title}</span><span>{[timeOf(x.stay.start) && `Check in from ${timeOf(x.stay.start)}`, roomOf(x.stay), x.stay.address || x.stay.to].filter(Boolean).join(', ')}</span></span>
                            : <span><span className="d">Nowhere to sleep yet</span><span className="link">Add a place to stay</span></span>}
                        </button>}
                  </li>
                );
              })}</ol>}
              {plans.length === 0 && pickMore}
            </div>}
          </div>
          {wide && plans.length > 0 && <Plans plans={plans} trip={trip} store={store}>{pickMore}</Plans>}
        </div>
        {wide && <Notes stop={stop} sheets={sheetsOf(trip, stop)} me={trip.people[me]} edit={store.edit} />}
      </div>
      <Scene svg={look === 'night' ? night : SCENES[look]} />
    </section>
  );
}

/** The room, without the number of nights: the dates already say that. */
const roomOf = (b: Booking) => b.details.replace(/(^|, *)\d+ nights?\b/gi, '').replace(/^, */, '');

const mapsLink = (p: Place) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${p.name}, ${p.city}` })}`;
const dayKey = (d: Day) => d.date ?? `any:${d.city}`;

/** The stickers picked for a stop. Tap one for Google Maps; the pencil lets you move or peel them off. */
function Plans({ plans, trip, store, children }: { plans: Plan[]; trip: Trip; store: Store; children: ReactNode }) {
  const [editing, setEditing] = useState(false);
  const days = tripDays(trip.stops);
  const move = (p: Place, key: string) => {
    const d = days.find((x) => dayKey(x) === key);
    if (d) store.edit([{ op: 'place', item: { ...p, day: d.date, city: d.date ? p.city : d.city } }]);
  };
  return (
    <div className={editing ? 'plans-box editing' : 'plans-box'}>
      <ul className="plans" aria-label="Places you picked">{plans.map(({ day, places }) => (
        <li key={day ?? 'any'}>
          <span className="chip">{day ? <><small>{weekday(day)}</small><span className="d">{dayNum(day)}</span><small>{month(day).slice(0, 3)}</small></> : <span className="d any">Any day</span>}</span>
          <span className="picks">{places.map((p) => editing
            ? <span key={p.id} className="pick">
                <span className="peel-wrap"><StickerRound art={artOf(p)} name={p.name} size={62} /><button className="peel" aria-label={`Remove ${p.name}`} onClick={() => store.edit([{ op: 'remove', list: 'places', id: p.id }])}>×</button></span>
                <b>{p.name}</b>
                <select aria-label={`Move ${p.name} to another day`} value={day ?? `any:${p.city}`} onChange={(e) => move(p, e.target.value)}>
                  {days.map((d) => <option key={dayKey(d)} value={dayKey(d)}>{d.date ? `${short(d.date)}, ${d.city}` : `${d.city}, any time`}</option>)}
                </select>
              </span>
            : <a key={p.id} className="pick" href={mapsLink(p)} target="_blank" rel="noreferrer" title={`Open ${p.name} in Google Maps`}><StickerRound art={artOf(p)} name={p.name} size={62} /><b>{p.name}</b></a>)}
          </span>
        </li>
      ))}</ul>
      <div className="row">{children}<button className={editing ? 'pill yellow edit-plans' : 'pen edit-plans'} aria-label={editing ? 'Done editing places' : 'Move or remove places'} aria-pressed={editing} onClick={() => setEditing(!editing)}>{editing ? 'Done' : PEN}</button></div>
    </div>
  );
}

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
