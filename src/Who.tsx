import { useState } from 'react';
import { FACES, type Me } from '../shared/account';
import { StickerArt } from './art';

export const Face = ({ face, size = 44 }: { face: string; size?: number }) => <span className="face" style={{ width: size, height: size }}><StickerArt art={face} /></span>;

/** Your name and the sticker that stands for you. */
export function Who({ me, go, save, cancel }: { me?: Me | null; go: string; save: (name: string, face: string) => Promise<unknown>; cancel?: () => void }) {
  const [name, setName] = useState(me?.name ?? '');
  const [face, setFace] = useState<string>(me?.face ?? 'cat');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <form className="form who-form" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true); setMsg('');
      try { await save(name.trim(), face); } catch (err) { setMsg((err as Error).message); }
      setBusy(false);
    }}>
      <label>Your name<input id="my-name" required maxLength={30} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
      <div role="radiogroup" aria-label="Pick your sticker"><b>Pick your sticker</b><div className="faces">{FACES.map((f) => <button key={f} type="button" role="radio" aria-checked={f === face} aria-label={f} onClick={() => setFace(f)}><Face face={f} size={56} /></button>)}</div></div>
      {msg && <p role="alert">{msg}</p>}
      <div className="row"><button className="pill red" disabled={busy || !name.trim()}>{busy ? 'One moment...' : go}</button>{cancel && <button type="button" className="link" onClick={cancel}>Never mind</button>}</div>
    </form>
  );
}
