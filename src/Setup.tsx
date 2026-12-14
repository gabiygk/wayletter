import { useLayoutEffect, useRef, useState } from 'react';
import { CITIES, cityOf } from '../shared/catalog';
import type { Op, Person, Stop, Trip } from '../shared/model';
import { findPlace, uid } from './api';
import { swapStops } from './timeline';

type Draft = { id: string; city: string; start: string; end: string };

/** First visit, and later "Change cities or dates". */
export function Setup({ trip, edit, done }: { trip: Trip; edit: (ops: Op[]) => Promise<boolean>; done: (me?: Person) => void }) {
  const first = !trip.ready;
  const [title, setTitle] = useState(trip.title);
  const [a, setA] = useState(trip.people.a);
  const [b, setB] = useState(trip.people.b);
  const [stops, setStops] = useState<Draft[]>(trip.stops.length ? trip.stops : [{ id: uid(), city: 'Tokyo', start: '', end: '' }, { id: uid(), city: 'Nagano', start: '', end: '' }]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (i: number, x: Partial<Draft>) => setStops(stops.map((s, n) => {
    if (n === i) return { ...s, ...x };
    // The next city starts the day this one ends, so keep them joined.
    if (n === i + 1 && x.end && s.start === stops[i].end && (!s.end || x.end <= s.end)) return { ...s, start: x.end };
    return s;
  }));
  // Follow a card when it moves, so it doesn't jump out from under your finger.
  const moved = useRef<{ id: string; by: -1 | 1; top: number } | null>(null);
  const move = (i: number, by: -1 | 1, button: HTMLElement) => {
    moved.current = { id: stops[i].id, by, top: button.getBoundingClientRect().top };
    setStops(swapStops(stops, by < 0 ? i - 1 : i));
  };
  useLayoutEffect(() => {
    const m = moved.current;
    if (!m) return;
    moved.current = null;
    const card = document.getElementById(`stop-${m.id}`);
    const same = card?.querySelector<HTMLButtonElement>(m.by < 0 ? '.up' : '.down');
    if (!card || !same) return;
    window.scrollBy(0, same.getBoundingClientRect().top - m.top);
    (same.disabled ? card.querySelector<HTMLButtonElement>('.move:not(:disabled)') : same)?.focus({ preventScroll: true });
  }, [stops]);

  const save = async () => {
    const full = stops.filter((s) => s.city.trim() && s.start && s.end);
    if (full.some((s) => s.end < s.start)) return setMsg('One city ends before it starts.');
    if (stops.some((s) => (s.start || s.end) && !full.includes(s))) return setMsg('Each city needs a name and both dates. Or clear its dates to skip it.');
    setBusy(true);
    const ops: Op[] = [{ op: 'trip', title: title.trim(), people: { a: a.trim(), b: b.trim() } }];
    for (const s of full) {
      const old = trip.stops.find((x) => x.id === s.id);
      const city = s.city.trim();
      const pos = old?.city === city && old.lat != null ? old : cityOf(city) ?? (await findPlace(`${city}, Japan`));
      const item: Stop = { id: s.id, city, start: s.start, end: s.end, lat: pos?.lat ?? null, lng: pos?.lng ?? null };
      ops.push({ op: 'stop', item });
    }
    for (const old of trip.stops) if (!full.some((s) => s.id === old.id)) ops.push({ op: 'remove', list: 'stops', id: old.id });
    const ok = await edit(ops);
    setBusy(false);
    if (ok) done(first ? 'a' : undefined); else setMsg("That didn't save. Try again.");
  };

  return (
    <main className="setup">
      <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <h1>{first ? "Let's pack" : 'Change of plan'}</h1>
        <label>Call the trip<input id="s-title" required maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="two">
          <label>{first ? "Your name" : "One of you"}<input id="s-a" required maxLength={30} value={a} onChange={(e) => setA(e.target.value)} /></label>
          <label>{first ? "And the other traveler" : "The other one"}<input id="s-b" required maxLength={30} value={b} onChange={(e) => setB(e.target.value)} /></label>
        </div>
        <h2>Where and when</h2>
        {first && <p>Not sure yet? Leave the dates empty. Hotel emails add their city for you.</p>}
        <datalist id="cities">{CITIES.map((c) => <option key={c.name} value={c.name} />)}</datalist>
        {stops.map((s, i) => (
          <fieldset key={s.id} id={`stop-${s.id}`}>
            <label>City<input list="cities" maxLength={60} value={s.city} onChange={(e) => set(i, { city: e.target.value })} /></label>
            <label>From<input type="date" value={s.start} onChange={(e) => set(i, { start: e.target.value })} /></label>
            <label>Until<input type="date" min={s.start} value={s.end} onChange={(e) => set(i, { end: e.target.value })} /></label>
            <div className="tools"><button type="button" className="link" aria-label={`Remove ${s.city || 'city'}`} onClick={() => setStops(stops.filter((_, n) => n !== i))}>Remove</button>
              {stops.length > 1 && <span>
                <button type="button" className="move up" disabled={i === 0} aria-label={`Move ${s.city || 'city'} earlier`} onClick={(e) => move(i, -1, e.currentTarget)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7" /></svg></button>
                <button type="button" className="move down" disabled={i === stops.length - 1} aria-label={`Move ${s.city || 'city'} later`} onClick={(e) => move(i, 1, e.currentTarget)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M5 12l7 7 7-7" /></svg></button>
              </span>}</div>
          </fieldset>
        ))}
        <button type="button" className="pill yellow" onClick={() => setStops([...stops, { id: uid(), city: '', start: stops.at(-1)?.end ?? '', end: '' }])}>Add a city</button>
        {msg && <p role="alert">{msg}</p>}
        <div className="row"><button className="pill red" disabled={busy}>{busy ? 'Saving...' : first ? 'Off we go' : 'Save'}</button>{!first && <button type="button" className="link" onClick={() => done()}>Never mind</button>}</div>
      </form>
    </main>
  );
}
