import { lazy, Suspense, useEffect, useState, type CSSProperties } from 'react';
import type { Booking, Person } from '../shared/model';
import { call, DEMO, useTrip } from './api';
import { BookingForm, type Blank } from './BookingForm';
import { MailScreen } from './Mail';
import { Money } from './Money';
import { Scene } from './Scene';
import { Setup } from './Setup';
import { TripScreen } from './Trip';
import hero from './scenes/hero.svg?raw';

const Places = lazy(() => import('./Places'));
const TABS = [['trip', 'Trip'], ['places', 'Places'], ['money', 'Money'], ['mail', 'Mail']] as const;
type Tab = (typeof TABS)[number][0];
const tabNow = (): Tab => TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? 'trip';

const readMe = (): Person | null => { try { const m = localStorage.getItem('me'); return m === 'a' || m === 'b' ? m : null; } catch { return null; } };

export function App() {
  const store = useTrip();
  const { state, oops, setOops } = store;
  const [tab, setTab] = useState<Tab>(tabNow);
  const [city, setCity] = useState<{ city: string; day?: string | null } | null>(null);
  const [me, setMe] = useState<Person | null>(DEMO ? 'a' : readMe);
  const [editing, setEditing] = useState<Booking | 'new' | Blank | null>(null);
  const [settings, setSettings] = useState(false);

  useEffect(() => { const f = () => setTab(tabNow()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { scrollTo(0, 0); }, [tab]);
  useEffect(() => { if (!oops) return; const t = setTimeout(() => setOops(''), 6000); return () => clearTimeout(t); }, [oops, setOops]);

  const chooseMe = (p: Person) => { try { localStorage.setItem('me', p); } catch { /* private window */ } setMe(p); };

  if (state.phase === 'loading') return <Cover><p>Unpacking...</p></Cover>;
  if (state.phase === 'login') return <Login done={store.load} />;
  if (state.phase === 'setup') return <Cover><p>Almost there. {state.message}</p></Cover>;
  if (state.phase !== 'ready') return <Cover><p>Can't reach the trip right now.</p><button className="pill red" onClick={store.load}>Try again</button></Cover>;

  const { trip, mail, address } = state.data;
  if (!trip.ready || settings) return <Setup trip={trip} edit={store.edit} done={(p) => { if (p) chooseMe(p); setSettings(false); }} />;
  if (!me) return (
    <Cover><p>Who's this?</p><div className="row">{(['a', 'b'] as const).map((p) => <button key={p} className="pill red" onClick={() => chooseMe(p)}>{trip.people[p]}</button>)}</div></Cover>
  );

  const go = (t: Tab, at: { city: string; day?: string | null } | null = null) => { setCity(at); location.hash = t; };
  const bg = { trip: 'var(--pink)', places: 'var(--paper)', money: 'var(--red)', mail: 'var(--yellow)' }[tab];
  const waiting = mail.filter((m) => m.status !== 'reading' && !m.filed).length;

  return (
    <div className="app" style={{ '--ground': bg } as CSSProperties}>
      <nav aria-label="Sections" className={`noren${{ trip: '', places: ' light', money: ' dark', mail: '' }[tab]}`}>
        <div>
          {TABS.map(([t, label]) => (
            <a key={t} href={`#${t}`} aria-current={tab === t ? 'page' : undefined}>
              {label}{t === 'mail' && waiting > 0 && <i aria-label={`${waiting} waiting`}>{waiting}</i>}
            </a>
          ))}
        </div>
      </nav>
      {tab === 'trip' && <TripScreen trip={trip} me={me} notMe={() => setMe(null)} store={store} openBooking={setEditing} openPlaces={(c, day) => go('places', { city: c, day })} openSettings={() => setSettings(true)} />}
      {tab === 'places' && <Suspense fallback={<p className="wrap">Unfolding the map...</p>}><Places trip={trip} me={me} edit={store.edit} startAt={city} openSettings={() => setSettings(true)} /></Suspense>}
      {tab === 'money' && <Money trip={trip} openBooking={setEditing} />}
      {tab === 'mail' && <MailScreen trip={trip} mail={mail} address={address} me={me} store={store} />}
      {editing && <BookingForm people={trip.people} booking={editing === 'new' || 'blank' in editing ? null : editing} blank={editing !== 'new' && 'blank' in editing ? editing : undefined} me={me} edit={store.edit} close={() => setEditing(null)} />}
      <div className="toast" role="status">{oops && <span>{oops}</span>}</div>
    </div>
  );
}

const Cover = ({ children }: { children: React.ReactNode }) => (
  <main className="cover">
    <div><h1>Our trip</h1>{children}</div>
    <Scene svg={hero} />
  </main>
);

function Login({ done }: { done: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <Cover>
      <form className="ask" onSubmit={async (e) => {
        e.preventDefault(); setBusy(true); setMsg('');
        try { await call('login', { password }); await done(); }
        catch (err) { const s = (err as { status?: number }).status; setMsg(s === 401 ? "That's not it. Try again." : s === 429 ? 'Too many tries. Wait a minute.' : (err as Error).message); }
        setBusy(false);
      }}>
        <label>Trip password<input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="pill red" disabled={busy}>Let me in</button>
        {msg && <p role="alert">{msg}</p>}
      </form>
    </Cover>
  );
}
