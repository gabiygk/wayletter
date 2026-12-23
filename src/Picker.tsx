import { useState } from 'react';
import { CITIES, POPULAR, REGIONS, type City, type Region } from '../shared/catalog';
import { BACK, SCENES } from './scenes';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const popular = POPULAR.map((n) => CITIES.find((c) => c.name === n)!);

/** Destination cards. The number is the order you'll go in. */
export function Picker({ chosen, pick }: { chosen: string[]; pick: (city: string) => void }) {
  const [region, setRegion] = useState<Region | ''>('');
  const [text, setText] = useState('');
  const q = text.trim();
  const list: City[] = q ? CITIES.filter((c) => `${c.name} ${c.kanji} ${c.say}`.toLowerCase().includes(q.toLowerCase())) : region ? CITIES.filter((c) => c.region === region) : popular;
  return (
    <div className="picker">
      <label>Find a place<input id="find-city" type="search" maxLength={60} value={text} placeholder="Kyoto, castle, beach..." onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} /></label>
      {!q && <div className="regions" role="group" aria-label="Part of Japan">{([['', 'Most visited'], ...REGIONS] as const).map(([r, name]) => <button key={r} type="button" aria-pressed={region === r} onClick={() => setRegion(r)}>{name}</button>)}</div>}
      <div className="dests">
        {list.map((c) => {
          const n = chosen.findIndex((x) => same(x, c.name));
          return (
            <button key={c.name} type="button" className={`dest ${c.scene}`} aria-pressed={n >= 0} style={{ background: BACK[c.scene] }} onClick={() => pick(c.name)}>
              <span className="dest-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: SCENES[c.scene] }} />
              <span className="dest-name"><b className="d">{c.name}</b><small>{c.say}</small></span>
              {n >= 0 && <i className="d" aria-label={`Stop ${n + 1}`}>{n + 1}</i>}
            </button>
          );
        })}
      </div>
      {q && !CITIES.some((c) => same(c.name, q)) && <button type="button" className="pill plain" onClick={() => { pick(q); setText(''); }}>Add "{q}"</button>}
    </div>
  );
}
