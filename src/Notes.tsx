import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Note, Op, Page, Sheet, Stop } from '../shared/model';
import { uid } from './api';
import { PEN, StickerArt } from './art';

/** A pasted list becomes one item per line, without its bullets. */
export const linesOf = (s: string) => s.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•◦–]\s+)?(?:\[[ xX]?\]\s*)?/, '').trim().slice(0, 300).trim()).filter(Boolean);

type Edit = (ops: Op[]) => Promise<boolean>;

const PEEKS = ['cat', 'fox', 'monkey', 'daruma'];

/** Optional sticky notes for a city, as many as you like: one each, one for your sister... */
export function Notes({ stop, sheets, me, edit }: { stop: Stop; sheets: Sheet[]; me: string; edit: Edit }) {
  const [fresh, setFresh] = useState('');
  const [choosing, setChoosing] = useState(false);
  const start = (kind: 'list' | 'text') => {
    const mine = `${me}'s ${kind === 'list' ? 'wish list' : 'notes'}`.slice(0, 60);
    const id = uid();
    // Your first one is named after you. The ones after that are for you to name.
    edit([{ op: 'page', item: { id, stop: stop.id, kind, title: sheets.some((s) => s.title === mine) ? '' : mine } }]);
    setFresh(id);
    setChoosing(false);
  };
  return (
    <div className="memos">
      {sheets.map((s, i) => <Memo key={s.id} sheet={s} look={i % PEEKS.length} fresh={s.id === fresh} settled={() => setFresh('')} edit={edit} />)}
      {choosing
        ? <div className="kinds" role="group" aria-label="What kind of note?">
            <button autoFocus onClick={() => start('list')}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 7a3.500 3.500 0 1 0 .1 0M10 20a3.500 3.500 0 1 0 .1 0M10 33a3.500 3.500 0 1 0 .1 0M22 12h20M22 25h20M22 38h14" /></svg><span className="d">Checklist</span><span>Things to tick off</span></button>
            <button onClick={() => start('text')}><svg viewBox="0 0 48 48" aria-hidden="true"><path d="M6 9h36M6 19h36M6 29h36M6 39h20" /></svg><span className="d">Lined paper</span><span>Write anything</span></button>
            <button className="link" onClick={() => setChoosing(false)}>Never mind</button>
          </div>
        : <button className="pill go" onClick={() => setChoosing(true)}>{sheets.length ? 'Add another note' : 'Add a note'}</button>}
    </div>
  );
}

function Memo({ sheet, look, fresh, settled, edit }: { sheet: Sheet; look: number; fresh: boolean; settled: () => void; edit: Edit }) {
  const { lines, ...page } = sheet;
  const [draft, setDraft] = useState('');
  const [asking, setAsking] = useState(false);
  const name = page.title || 'this note';
  const add = () => {
    const ops = linesOf(draft).map((text): Op => ({ op: 'note', item: { id: uid(), stop: page.stop, ...(page.id !== page.stop && { page: page.id }), text, done: false } }));
    // The server takes 60 steps at a time.
    for (let i = 0; i < ops.length; i += 60) edit(ops.slice(i, i + 60));
    setDraft('');
  };
  const toss = () => edit([{ op: 'remove', list: 'pages', id: page.id }]);
  return (
    <section className={`memo look-${look}`} aria-label={page.title || 'New note'}>
      <span className="peek"><StickerArt art={PEEKS[look]} /></span>
      <div className="memo-page">
        <Title key={page.title} page={page} fresh={fresh} settled={settled} edit={edit} />
        {page.kind === 'text' ? <Ruled page={page} edit={edit} /> : <>
        {lines.length > 0 && <ul>{lines.map((n) => (
          <li key={n.id} className={n.done ? 'done' : ''}>
            <button className="tick" role="checkbox" aria-checked={n.done} aria-label={n.text} onClick={() => edit([{ op: 'note', item: { ...n, done: !n.done } }])}><i>{n.done && <StickerArt art="blossom" />}</i></button>
            <Line key={n.text} note={n} edit={edit} />
            <button className="rub" aria-label={`Remove ${n.text}`} onClick={() => edit([{ op: 'remove', list: 'notes', id: n.id }])}>×</button>
          </li>
        ))}</ul>}
        <form onSubmit={(e) => { e.preventDefault(); add(); }}>
          <Grow label={`Add to ${name}`} placeholder="Something to buy" value={draft} change={setDraft} enter={add} leave={add} />
          {/* Keeps the keyboard up, so you can go straight on to the next one. */}
          <button className="pill ink" onMouseDown={(e) => e.preventDefault()}>Add</button>
        </form>
        </>}
        {asking
          ? <div className="row"><b>Throw away everything on it?</b><button className="link" onClick={toss}>Yes, throw it away</button><button className="link" onClick={() => setAsking(false)}>Keep it</button></div>
          : <button className="link" aria-label={`Throw away ${name}`} onClick={() => (lines.length || page.body ? setAsking(true) : toss())}>Throw away</button>}
      </div>
    </section>
  );
}

/** Tap the name to change it. */
function Title({ page, fresh, settled, edit }: { page: Page; fresh: boolean; settled: () => void; edit: Edit }) {
  const [title, setTitle] = useState(page.title);
  const box = useRef<HTMLHeadingElement>(null);
  const pick = () => { const t = box.current?.querySelector('textarea'); t?.focus(); t?.select(); };
  // A new note opens with its name selected, ready to type over. Only once, or it would pull you back from the list.
  useEffect(() => { if (fresh) { pick(); settled(); } }, []);
  const save = () => {
    const now = title.replace(/\s+/g, ' ').trim();
    if (now && now !== page.title) edit([{ op: 'page', item: { id: page.id, stop: page.stop, title: now } }]);
    else setTitle(page.title);
  };
  return (
    <h3 ref={box}>
      <Grow label="Name of this note" placeholder="Whose wish list?" value={title} change={setTitle} max={60} leave={save} enter={(b) => b.closest('.memo')?.querySelector<HTMLTextAreaElement>('form textarea, .ruled textarea')?.focus()} />
      <button className="pen" aria-label={`Rename ${page.title || 'this note'}`} onClick={pick}>{PEN}</button>
    </h3>
  );
}

/** Lined paper. Saves when you pause or leave, and keeps your words on screen if saving fails. */
function Ruled({ page, edit }: { page: Page; edit: Edit }) {
  const [draft, setDraft] = useState<string | null>(null);
  // What's typed but not sent yet.
  const unsent = useRef<string | null>(null);
  const timer = useRef(0);
  const send = () => {
    clearTimeout(timer.current);
    const body = unsent.current;
    if (body === null) return;
    unsent.current = null;
    edit([{ op: 'write', id: page.id, body: body.trim() }]).then((ok) => { if (!ok) { unsent.current ??= body; setDraft((d) => d ?? body); } });
  };
  const latest = useRef(send);
  latest.current = send;
  useEffect(() => () => latest.current(), []);
  const change = (s: string) => {
    setDraft(s);
    unsent.current = s;
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => latest.current(), 1200);
  };
  return <div className="ruled"><Grow label={`Write on ${page.title || 'this note'}`} placeholder="Write anything" value={draft ?? page.body ?? ''} change={change} max={10000} leave={() => { send(); setDraft(null); }} /></div>;
}

/** Tap the words to change them. Rubbing them all out removes the line. */
function Line({ note, edit }: { note: Note; edit: Edit }) {
  const [text, setText] = useState(note.text);
  const save = () => {
    const now = text.replace(/\s+/g, ' ').trim();
    if (!now) edit([{ op: 'remove', list: 'notes', id: note.id }]);
    else if (now !== note.text) edit([{ op: 'note', item: { ...note, text: now } }]);
    else setText(now);
  };
  return <Grow label={`Change ${note.text}`} value={text} change={setText} max={300} enter={(box) => box.blur()} leave={save} />;
}

type GrowProps = { label: string; value: string; change: (s: string) => void; enter?: (box: HTMLTextAreaElement) => void; leave: () => void; placeholder?: string; max?: number };

/** A text box as tall as what's in it: a hidden copy of the words behind it sets the height. */
const Grow = ({ label, value, change, enter, leave, placeholder, max }: GrowProps) => (
  <span className="grow" data-text={value || placeholder}>
    <textarea rows={1} aria-label={label} value={value} placeholder={placeholder} maxLength={max} enterKeyHint={enter && 'done'} onChange={(e) => change(e.target.value)} onBlur={leave}
      onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => { if (enter && e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); enter(e.currentTarget); } }} />
  </span>
);
