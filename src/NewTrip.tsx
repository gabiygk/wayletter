import { useState } from 'react';
import { cityOf } from '../shared/catalog';
import type { LookId, Op } from '../shared/model';
import { findPlace, uid } from './api';
import { addDays, count, dated } from './dates';
import { LookPicker } from './Look';
import { Picker } from './Picker';

/** Turns "land on the 20th, then three nights, then two" into dates. */
export function stopsFrom(start: string, list: { city: string; nights: number }[]) {
  let day = start;
  return list.map((x) => { const s = { city: x.city, start: day, end: addDays(day, x.nights) }; day = s.end; return s; });
}

export function NewTrip({ create, cancel }: { create: (title: string, look: LookId, ops: Op[]) => Promise<void>; cancel: () => void }) {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [look, setLook] = useState<LookId>('blossom');
  const [list, setList] = useState<{ city: string; nights: number }[]>([]);
  const [start, setStart] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const pick = (city: string) => setList((l) => (l.some((x) => x.city === city) ? l.filter((x) => x.city !== city) : [...l, { city, nights: 3 }]));
  const nights = (i: number, by: number) => setList(list.map((x, n) => (n === i ? { ...x, nights: Math.min(60, Math.max(0, x.nights + by)) } : x)));
  const to = (n: number) => { setMsg(''); setStep(n); scrollTo(0, 0); };
  const dates = start ? stopsFrom(start, list) : [];
  const name = title.trim() || 'Japan';

  const save = async () => {
    setBusy(true); setMsg('');
    try {
      const ops: Op[] = [{ op: 'trip', title: name }];
      for (const s of dates) {
        const at = cityOf(s.city) ?? (await findPlace(`${s.city}, Japan`));
        ops.push({ op: 'stop', item: { id: uid(), ...s, lat: at?.lat ?? null, lng: at?.lng ?? null } });
      }
      await create(name, look, ops);
    } catch (e) { setMsg((e as Error).message); setBusy(false); }
  };

  return (
    <main className="setup">
      <form className="form" onSubmit={(e) => { e.preventDefault(); if (step === 1) to(2); else if (step === 2) to(3); else save(); }}>
        {step === 1 && <>
          <h1>A new trip</h1>
          <label>Call it something<input id="n-title" maxLength={60} value={title} placeholder="Japan in spring" onChange={(e) => setTitle(e.target.value)} /></label>
          <h2>Pick a look</h2>
          <LookPicker now={look} pick={setLook} />
          <div className="row"><button className="pill red">Next</button><button type="button" className="link" onClick={cancel}>Never mind</button></div>
        </>}
        {step === 2 && <>
          <h1>Where to?</h1>
          <p>Tap places in the order you'll go.</p>
          <Picker chosen={list.map((x) => x.city)} pick={pick} />
          <div className="stick"><button className="pill red" disabled={!list.length}>{list.length ? `Next, with ${count(list.length, 'place')}` : 'Pick a place'}</button><button type="button" className="link" onClick={() => to(1)}>Back</button></div>
        </>}
        {step === 3 && <>
          <h1>When?</h1>
          <label>First day in Japan<input id="n-start" type="date" required value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <p>A guess is fine. You can move everything later.</p>
          <ol className="stays">{list.map((x, i) => (
            <li key={x.city}>
              <span><b className="d">{x.city}</b><small>{dates[i] ? `${dated(dates[i].start)}${x.nights ? ` to ${dated(dates[i].end)}` : ''}` : ' '}</small></span>
              <span className="step"><button type="button" aria-label={`One night less in ${x.city}`} disabled={x.nights === 0} onClick={() => nights(i, -1)}>−</button><b aria-live="polite">{x.nights ? `${x.nights} ${x.nights === 1 ? 'night' : 'nights'}` : 'day trip'}</b><button type="button" aria-label={`One night more in ${x.city}`} onClick={() => nights(i, 1)}>+</button></span>
            </li>
          ))}</ol>
          {msg && <p role="alert">{msg}</p>}
          <div className="row"><button className="pill red" disabled={busy || !start}>{busy ? 'Packing...' : 'Off we go'}</button><button type="button" className="link" onClick={() => to(2)}>Back</button></div>
        </>}
      </form>
    </main>
  );
}
