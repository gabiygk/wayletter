import { useState } from 'react';
import { EXAMPLE, type Accounts } from './api';
import { Box } from './Box';
import { TripTile } from './People';
import { Face, Who } from './Who';

type Props = { account: Accounts; plan: () => void; join: () => void; go: (id: string) => void };

/** You, and every trip you're on. */
export function You({ account, plan, join, go }: Props) {
  const { me, trips, now } = account;
  const [edit, setEdit] = useState(false);
  const [bye, setBye] = useState(false);
  if (!me) return (
    <main className="wrap you">
      <h1>Just looking</h1>
      <p className="lead">This is a made-up trip. Tap anything, nothing is saved.</p>
      <div className="row"><button className="pill red" onClick={() => account.open('')}>Plan my own</button></div>
    </main>
  );
  const today = new Date().toLocaleDateString('en-CA');
  const over = (e: string) => !!e && e < today;
  const next = trips.filter((t) => !over(t.end)).sort((a, b) => (a.start || '9').localeCompare(b.start || '9'));
  const past = trips.filter((t) => over(t.end)).sort((a, b) => b.start.localeCompare(a.start));
  return (
    <main className="wrap you">
      {edit ? <Who me={me} go="Save" save={async (n, f) => { await account.profile(n, f); setEdit(false); }} cancel={() => setEdit(false)} />
        : <header><Face face={me.face} size={84} /><div><h1>{me.name}</h1><button className="link" onClick={() => setEdit(true)}>Change name or sticker</button></div></header>}
      <h2>{trips.length ? 'Your trips' : 'No trips yet'}</h2>
      {next.length > 0 && <div className="tiles">{next.map((t) => <TripTile key={t.id} t={t} on={t.id === now} open={() => go(t.id)} />)}</div>}
      <div className="row you-do"><button className="pill red" onClick={plan}>{trips.length ? 'Plan another trip' : 'Plan a trip'}</button><button className="pill plain" onClick={join}>I have an invite</button></div>
      {past.length > 0 && <><h2>Been there</h2><div className="tiles">{past.map((t) => <TripTile key={t.id} t={t} on={t.id === now} open={() => go(t.id)} />)}</div></>}
      <div className="row you-end">{now !== EXAMPLE && <button className="link" onClick={() => go(EXAMPLE)}>See an example trip</button>}<button className="link" onClick={() => setBye(true)}>Delete my account</button></div>
      {bye && <Bye account={account} close={() => setBye(false)} />}
    </main>
  );
}

function Bye({ account, close }: { account: Accounts; close: () => void }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const mine = account.trips.filter((t) => t.people.length === 1), shared = account.trips.filter((t) => t.people.length > 1);
  return (
    <Box close={close} className="paper">
      <h2 className="box-title">Delete your account?</h2>
      <p>Your name, your sticker and your sign-in go for good. This can't be undone.</p>
      {mine.length > 0 && <p><b>Deleted:</b> {mine.map((t) => t.title).join(', ')}.</p>}
      {shared.length > 0 && <p><b>Kept for the others:</b> {shared.map((t) => t.title).join(', ')}. Bookings that are only yours come off. Hotels, places and notes you shared stay, and so does anything you wrote in them.</p>}
      {msg && <p role="alert">{msg}</p>}
      <div className="row box-end"><button className="pill red" disabled={busy} onClick={async () => { setBusy(true); try { await account.bye(); } catch (e) { setMsg((e as Error).message); setBusy(false); } }}>{busy ? 'Deleting...' : 'Delete my account'}</button><button className="link" onClick={close}>Keep it</button></div>
    </Box>
  );
}
