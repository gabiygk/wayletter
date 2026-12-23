import { Share } from '@capacitor/share';
import { useEffect, useState } from 'react';
import { MOST_PEOPLE, readCode, showCode, type Invite, type Member, type Peek, type TripCard, type TripView } from '../shared/account';
import { ask, type Accounts } from './api';
import { Box } from './Box';
import { count, monthDay } from './dates';
import { lookOf } from './looks';
import { Face } from './Who';

const names = (p: { name: string }[]) => p.map((x) => x.name).join(', ').replace(/, ([^,]*)$/, ' and $1');
export const when = (t: TripCard) => (t.start ? `${monthDay(t.start)} to ${monthDay(t.end)}, ${t.start.slice(0, 4)}` : 'No dates yet');

/** Who's on the trip, the code that lets more people in, and the way out. */
export function PeopleBox({ id, title, people, me, took, left, close }: { id: string; title: string; people: Member[]; me: string; took: (v: TripView) => void; left: () => Promise<void>; close: () => void }) {
  const [inv, setInv] = useState<Invite | null>(null);
  const [msg, setMsg] = useState('');
  const [note, setNote] = useState('');
  const [sure, setSure] = useState('');
  const [busy, setBusy] = useState(false);
  const boss = people.find((p) => p.owner)?.id === me;
  const others = people.filter((p) => p.id !== me);
  const full = people.length >= MOST_PEOPLE;
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setMsg(''); setNote(''); try { await f(); } catch (e) { setMsg((e as Error).message); } setBusy(false); setSure(''); };
  const code = (fresh: boolean) => run(async () => setInv(await ask<Invite>({ do: 'invite', trip: id, fresh })));
  useEffect(() => { if (!full) code(false); }, []);

  const send = async () => {
    if (!inv) return;
    const text = `Come plan "${title}" with me in Wayletter. Open the app, tap "I have an invite" and type ${showCode(inv.code)}. The code works until ${monthDay(inv.until)}.`;
    try {
      if ((await Share.canShare()).value) await Share.share({ text, dialogTitle: 'Invite someone' });
      else { await navigator.clipboard.writeText(text); setNote('Invite copied. Paste it in a message.'); }
    } catch (e) { if (!/cancel|abort/i.test(String(e))) setNote('Read them the code instead.'); }
  };

  return (
    <Box close={close} className="paper">
      <h2 className="box-title">{others.length ? "Who's coming" : 'Bring someone'}</h2>
      <ul className="people">{people.map((p) => (
        <li key={p.id}><Face face={p.face} /><span><b>{p.name}{p.id === me ? ' (you)' : ''}</b>{p.owner && people.length > 1 && <small>Runs the trip</small>}</span>
          {boss && p.id !== me && <button className="link" disabled={busy} onClick={() => (sure === p.id ? run(async () => { took(await ask<TripView>({ do: 'kick', trip: id, who: p.id })); setInv(null); await code(false); }) : setSure(p.id))}>{sure === p.id ? 'Tap again to remove' : 'Remove'}</button>}
        </li>
      ))}</ul>
      {full ? <p>This trip is full. It holds {MOST_PEOPLE} people.</p> : <div className="ticket">
        <small>Invite code</small>
        <output className="d" aria-label="Invite code">{inv ? showCode(inv.code) : '····-····'}</output>
        <small>{inv ? `Works until ${monthDay(inv.until)}. Anyone with it can see and change this trip.` : ' '}</small>
        <div className="row"><button className="pill red" disabled={!inv} onClick={send}>Send invite</button><button className="link" disabled={busy || !inv} onClick={() => code(true)}>New code</button></div>
        {note && <p role="status">{note}</p>}
      </div>}
      {msg && <p role="alert">{msg}</p>}
      <div className="row box-end">
        <button className="pill ink" onClick={close}>Done</button>
        {others.length > 0 && <button className="link" disabled={busy} onClick={() => (sure === 'leave' ? run(async () => { await ask({ do: 'leave', trip: id }); await left(); }) : setSure('leave'))}>{sure === 'leave' ? 'Tap again to leave' : 'Leave this trip'}</button>}
        {boss && <button className="link" disabled={busy} onClick={() => (sure === 'drop' ? run(async () => { await ask({ do: 'drop', trip: id }); await left(); }) : setSure('drop'))}>{sure === 'drop' ? 'Tap again to delete' : 'Delete this trip'}</button>}
      </div>
      {sure === 'leave' && <p>Bookings that are only yours go with you. Everything shared stays.{boss ? ` ${others[0].name} will run the trip.` : ''}</p>}
      {sure === 'drop' && <p>This deletes it for {others.length ? `${names(others)} too` : 'good'}. It can't be undone.</p>}
    </Box>
  );
}

/** Type a code, see the trip, then say yes. */
export function JoinBox({ account, first = '', close }: { account: Accounts; first?: string; close: () => void }) {
  const [text, setText] = useState(first);
  const [got, setGot] = useState<Peek | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const look = async (t: string) => {
    if (!readCode(t)) return setMsg('A code has eight letters and numbers, like ABCD-EFGH.');
    setBusy(true); setMsg('');
    try { setGot(await ask<Peek>({ do: 'peek', code: t })); } catch (e) { setMsg((e as Error).message); }
    setBusy(false);
  };
  useEffect(() => { if (first) look(first); }, []);
  const join = async () => {
    setBusy(true); setMsg('');
    try { if (got!.already) account.open(got!.card.id); else await account.join(text); location.hash = 'trip'; close(); } catch (e) { setMsg((e as Error).message); setBusy(false); }
  };
  return (
    <Box close={close} className="paper">
      {!got ? <form className="form" onSubmit={(e) => { e.preventDefault(); look(text); }}>
        <h2>Got an invite?</h2>
        <label>Type or paste the code<input id="code" autoFocus autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} maxLength={300} placeholder="ABCD-EFGH" value={text} onChange={(e) => setText(e.target.value)} /></label>
        {msg && <p role="alert">{msg}</p>}
        <div className="row"><button className="pill red" disabled={busy || !text.trim()}>{busy ? 'Looking...' : 'Find the trip'}</button><button type="button" className="link" onClick={close}>Never mind</button></div>
      </form> : <>
        <h2 className="box-title">{got.already ? "You're already on this one" : `${got.by || 'Someone'} wants you along`}</h2>
        <TripTile t={got.card} />
        {msg && <p role="alert">{msg}</p>}
        <div className="row box-end"><button className="pill red" disabled={busy} onClick={join}>{busy ? 'One moment...' : got.already ? 'Open it' : 'Join the trip'}</button><button className="link" onClick={close}>Not now</button></div>
      </>}
    </Box>
  );
}

/** A trip in a list, in its own look. */
export function TripTile({ t, open, on }: { t: TripCard; open?: () => void; on?: boolean }) {
  const l = lookOf(t.look);
  const inside = <>
    <span className="tile-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: l.svg }} />
    <span className="tile-text"><b className="d">{t.title}</b><small>{when(t)}</small><small>{t.cities.length ? t.cities.slice(0, 4).join(', ') + (t.cities.length > 4 ? ` and ${count(t.cities.length - 4, 'more', 'more')}` : '') : ''}</small></span>
    <span className="stack" aria-label={names(t.people)}>{t.people.slice(0, 5).map((p) => <Face key={p.id} face={p.face} size={34} />)}</span>
  </>;
  const style = { background: l.sky, color: l.ink };
  return open ? <button className="tile" style={style} aria-current={on || undefined} onClick={open}>{inside}{on && <span className="tile-on">Open now</span>}</button> : <div className="tile" style={style}>{inside}</div>;
}
