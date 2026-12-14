import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { cityOf, IDEAS, sceneOf, shuffled, stickerFor, type Idea, type Scene } from '../shared/catalog';
import type { Booking, Op, Person, Place, Trip } from '../shared/model';
import { call, findHotel, findPlace, hotelKey, uid } from './api';
import { artOf, StickerRound } from './art';
import { dayNum, longDay, month, short, weekday } from './dates';
import { TripMap, type Pin } from './TripMap';
import { hotelsOn, tripDays, type Day } from './timeline';

type Props = { trip: Trip; me: Person; edit: (ops: Op[]) => Promise<boolean>; startAt: { city: string; day?: string | null } | null; openSettings: () => void };
const keyOf = (d: Day) => d.date ?? `any:${d.city}`;
const sameCity = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
/** Day buttons and the map take their color from the city's picture. */
const TONE: Record<Scene, string> = { city: 'red', festival: 'red', mountain: 'cedar', snow: 'cedar', temple: 'wine', lake: 'wine', coast: 'plum', harbor: 'plum' };
const GREEN: Scene[] = ['mountain', 'snow', 'lake', 'coast'];

const directions = (q: string) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: q })}`;
/** A hotel's spot, unless the hotel has changed since it was looked up. */
const spotOf = (b: Booking) => (b.at?.q === hotelKey(b) ? b.at : undefined);
const remembered = new Map<string, Idea[]>();

export default function Places({ trip, me, edit, startAt, openSettings }: Props) {
  const days = useMemo(() => tripDays(trip.stops), [trip.stops]);
  const [dayKey, setDayKey] = useState(() => {
    const today = new Date().toLocaleDateString('en-CA');
    const d = (startAt && (days.find((x) => x.date === (startAt.day ?? null) && sameCity(x.city, startAt.city)) ?? days.find((x) => sameCity(x.city, startAt.city)))) || days.find((x) => x.date === today) || days[0];
    return d ? keyOf(d) : '';
  });
  const [hot, setHot] = useState('');
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState('');
  const [note, setNote] = useState('');
  const [, refresh] = useState(0);

  const day = days.find((d) => keyOf(d) === dayKey) ?? days[0];
  const hotels = hotelsOn(trip, day?.date ?? null);
  // Find each hotel once. Its spot is saved with the booking, for both of you.
  const asked = useRef(new Set<string>());
  const lost = hotels.filter((h) => !spotOf(h)).map((h) => h.id + hotelKey(h)).join();
  useEffect(() => {
    for (const h of hotels) {
      const key = h.id + hotelKey(h);
      if (spotOf(h) || asked.current.has(key)) continue;
      asked.current.add(key);
      findHotel(h).then((at) => { if (at) edit([{ op: 'spot', id: h.id, at }]); }, () => {});
    }
  }, [lost]);
  if (!day) return <main className="wrap empty"><h1>No cities yet</h1><p className="lead">Add your cities and dates, then the stickers come out.</p><button className="pill red" onClick={openSettings}>Add cities</button></main>;

  const known = cityOf(day.city);
  const scene = (city: string) => sceneOf(city, trip.stops.find((s) => sameCity(s.city, city)));
  const stop = trip.stops.find((s) => sameCity(s.city, day.city));
  const center = stop?.lat != null && stop.lng != null ? { lat: stop.lat, lng: stop.lng } : known ? { lat: known.lat, lng: known.lng } : null;
  const here = trip.places.filter((p) => p.day === day.date && (day.date ? true : sameCity(p.city, day.city)));
  const taken = new Set(trip.places.map((p) => p.name.toLowerCase()));
  const ideas = [...(known ? IDEAS[known.name] ?? [] : []), ...(remembered.get(day.city) ?? [])].filter((i) => !taken.has(i.name.toLowerCase()));
  const pins: Pin[] = [
    ...hotels.flatMap((h) => { const at = spotOf(h); return at ? [{ id: h.id, name: h.title, art: 'bed', lat: at.lat, lng: at.lng, saved: true, home: true }] : []; }),
    ...ideas.flatMap((i) => (i.lat != null && i.lng != null ? [{ id: `idea:${i.name}`, name: i.name, art: i.art, lat: i.lat, lng: i.lng, saved: false }] : [])),
    ...here.flatMap((p) => (p.lat != null && p.lng != null ? [{ id: p.id, name: p.name, art: artOf(p), lat: p.lat, lng: p.lng, saved: true }] : [])),
  ];
  const hotIdea = ideas.find((i) => `idea:${i.name}` === hot);
  const hotHotel = hotels.find((h) => h.id === hot);
  const hotPlace = here.find((p) => p.id === hot);
  const count = (d: Day) => trip.places.filter((p) => p.day === d.date && (d.date || sameCity(p.city, d.city))).length;
  const pick = (k: string) => { setDayKey(k); setHot(''); setNote(''); };

  const stick = async (i: Idea) => {
    let { lat, lng } = i;
    if (lat == null) {
      setBusy(i.name);
      const f = await findPlace(`${i.name}, ${day.city}`, center) ?? await findPlace(i.name, center);
      lat = f?.lat ?? null; lng = f?.lng ?? null;
      setBusy('');
    }
    const item: Place = { id: uid(), name: i.name, why: i.why, city: day.city, art: i.art, day: day.date, lat, lng, by: me };
    edit([{ op: 'place', item }]);
    setHot(item.id);
    setNote(lat == null ? `${i.name} is on the list, but I couldn't find it on the map.` : '');
  };

  const addOwn = async () => {
    const q = draft.trim();
    if (!q) return;
    setBusy('own'); setNote('');
    const link = /https?:\/\//.test(q);
    const f = await findPlace(q, center);
    setBusy('');
    if (link && !f?.name) return setNote("Couldn't open that link. Try typing the name instead.");
    const name = (link ? f!.name : q).slice(0, 120);
    const item: Place = { id: uid(), name, why: '', city: day.city, art: stickerFor(name, f?.kind), day: day.date, lat: f?.lat ?? null, lng: f?.lng ?? null, by: me };
    edit([{ op: 'place', item }]);
    setDraft(''); setHot(item.id);
    setNote(f?.lat == null ? `${name} is on the list, but I couldn't find it on the map. A Google Maps link works better.` : '');
  };

  const more = async () => {
    setBusy('ideas'); setNote('');
    try {
      const { ideas: got } = await call<{ ideas: Omit<Idea, 'lat' | 'lng'>[] }>('ideas', { city: day.city, month: month(day.date ?? trip.stops[0].start), have: [...ideas.map((i) => i.name), ...trip.places.map((p) => p.name)].slice(0, 80) });
      const old = remembered.get(day.city) ?? [];
      remembered.set(day.city, [...old, ...got.filter((g) => ![...ideas, ...old].some((i) => i.name.toLowerCase() === g.name.toLowerCase())).map((g) => ({ ...g, lat: null, lng: null }))]);
      refresh((n) => n + 1);
    } catch { setNote('No new ideas right now. Try again in a minute.'); }
    setBusy('');
  };

  return (
    <main className="places">
      <div className="days" role="group" aria-label="Choose a day">
        {days.map((d) => {
          const n = count(d), on = keyOf(d) === keyOf(day);
          return (
            <button key={keyOf(d)} aria-pressed={on} className={TONE[scene(d.city)]} onClick={() => pick(keyOf(d))} aria-label={`${d.date ? short(d.date) : 'Any time'}, ${d.city}, ${n} saved`}>
              <span>{d.date ? weekday(d.date) : d.city}</span><span className="d">{d.date ? dayNum(d.date) : 'any'}</span><i>{'●'.repeat(Math.min(n, 5))}</i>
            </button>
          );
        })}
      </div>
      <div className="cols">
        <section>
          <div className="pad"><h1>{day.date ? `${longDay(day.date)} ${dayNum(day.date)}` : 'Any time'}</h1><p className="sub">{day.date ? `in ${day.city}` : `Saved for ${day.city}, no day picked`}</p></div>
          <TripMap pins={pins} hot={hot} onPick={setHot} center={center} hills={GREEN.includes(scene(day.city))} view={[day.city, dayKey, ...hotels.map((h) => (spotOf(h) ? `${h.id}${spotOf(h)!.lat}` : ''))].join()} />
          {(hotIdea || hotPlace || hotHotel) && <div className="picked">
            {hotIdea ? <><div><b>{hotIdea.name}</b><p>{hotIdea.why}</p></div><button className="pill red" onClick={() => stick(hotIdea)}>Stick it on</button></>
              : hotPlace ? <><div><b>{hotPlace.name}</b><p>{hotPlace.why || (hotPlace.by ? `Added by ${trip.people[hotPlace.by]}` : '')}</p></div><a className="pill ink" target="_blank" rel="noreferrer" href={directions(`${hotPlace.name}, ${hotPlace.city}`)}>Directions</a></>
              : hotHotel ? <><div><b>{hotHotel.title}</b><p>{hotHotel.address || hotHotel.to}</p></div><a className="pill ink" target="_blank" rel="noreferrer" href={directions([hotHotel.title, hotHotel.address || hotHotel.to].filter(Boolean).join(', '))}>Directions</a></>
              : null}
          </div>}
          {hotHotel && <Fix key={hotHotel.id} stay={hotHotel} edit={edit} />}
        </section>
        <section className="pad side">
          {here.map((p) => (
            <article key={p.id} className="saved">
              <button className="swap" aria-label={`Surprise me with another sticker for ${p.name}`} onClick={() => edit([{ op: 'place', item: { ...p, art: shuffled(artOf(p), trip.places.map(artOf)) } }])}><StickerRound art={artOf(p)} name={p.name} size={92} /><svg className="shuffle" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h3.500L16 17h4M3 17h3.500L9 14.300M13 10L16 7h4M17.500 4l3 3-3 3M17.500 14l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
              <div>
                <h2>{p.name}</h2><p>{p.why || (p.by ? `Added by ${trip.people[p.by]}` : '')}</p>
                <div className="row">
                  <select aria-label={`Move ${p.name} to another day`} value={keyOf(day)} onChange={(e) => { const d = days.find((x) => keyOf(x) === e.target.value)!; edit([{ op: 'place', item: { ...p, day: d.date, city: d.date ? p.city : d.city } }]); }}>
                    {days.map((d) => <option key={keyOf(d)} value={keyOf(d)}>{d.date ? `${short(d.date)}, ${d.city}` : `${d.city}, any time`}</option>)}
                  </select>
                  <button className="link" onClick={() => edit([{ op: 'remove', list: 'places', id: p.id }])}>Peel off</button>
                </div>
              </div>
            </article>
          ))}
          <form className="own" onSubmit={(e) => { e.preventDefault(); addOwn(); }}>
            <label>Make your own sticker<input id="own" value={draft} maxLength={1500} onChange={(e) => setDraft(e.target.value)} placeholder="Place or Google Maps link" /></label>
            <button className="pill ink" disabled={busy === 'own'}>{busy === 'own' ? 'Looking...' : 'Add'}</button>
          </form>
          <p role="status" className="note">{note}</p>
        </section>
        <section className="pad under">
          <h2 className="sheet-title">Stickers for {day.city}</h2>
          <div className="sheet">
            {ideas.map((i) => (
              <button key={i.name} disabled={busy === i.name} onClick={() => stick(i)} style={{ opacity: busy === i.name ? 0.5 : 1 } as CSSProperties}>
                <StickerRound art={i.art} name={i.name} size={118} /><span className="d">{i.name}</span><span>{i.why}</span>
              </button>
            ))}
          </div>
          <button className="pill yellow more" disabled={busy === 'ideas'} onClick={more}>{busy === 'ideas' ? 'Thinking...' : 'More ideas'}</button>
        </section>
      </div>
    </main>
  );
}

/** When the map only knows the hotel's town, a Google Maps link pins the exact spot. */
function Fix({ stay, edit }: { stay: Booking; edit: Props['edit'] }) {
  const [link, setLink] = useState('');
  const [msg, setMsg] = useState('');
  const at = spotOf(stay);
  if (!at || at.exact) return null;
  const pin = async () => {
    setMsg('Looking...');
    const f = await findPlace(link.trim(), at);
    if (f?.lat == null || f.lng == null) return setMsg("Couldn't find that one. Try the link from Google Maps' Share button.");
    edit([{ op: 'spot', id: stay.id, at: { lat: f.lat, lng: f.lng, exact: true, q: hotelKey(stay) } }]);
  };
  return (
    <form className="fix pad" onSubmit={(e) => { e.preventDefault(); pin(); }}>
      <label>The map only knows it's in {stay.to}. Paste its Google Maps link to pin the exact spot.<input required maxLength={1500} value={link} onChange={(e) => setLink(e.target.value)} /></label>
      <button className="link">Pin it</button>
      {msg && <p role="status">{msg}</p>}
    </form>
  );
}
