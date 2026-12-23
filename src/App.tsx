import { App as Phone } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { lazy, Suspense, useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { readCode } from '../shared/account';
import type { Booking } from '../shared/model';
import { EXAMPLE, useAccount, useTrip, type Accounts } from './api';
import { Box } from './Box';
import { BookingForm, type Blank } from './BookingForm';
import { LookBox } from './Look';
import { colors, isDark, lookOf, LOOKS } from './looks';
import { MailScreen } from './Mail';
import { Money } from './Money';
import { NewTrip } from './NewTrip';
import { JoinBox, PeopleBox } from './People';
import { Scene } from './Scene';
import { Setup } from './Setup';
import { TripScreen } from './Trip';
import { Face, Who } from './Who';
import { You } from './You';

const Places = lazy(() => import('./Places'));
const TABS = [['trip', 'Trip'], ['places', 'Places'], ['money', 'Money'], ['mail', 'Mail'], ['you', 'You']] as const;
type Tab = (typeof TABS)[number][0];
const tabNow = (): Tab => TABS.find(([t]) => `#${t}` === location.hash)?.[0] ?? 'trip';

/** A white clock on dark pages, a dark one on light pages. */
const useClock = (ground: string) => useEffect(() => { if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: isDark(ground) ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {}); }, [ground]);

export function App() {
  const account = useAccount();
  const [planning, setPlanning] = useState(false);
  /** The invite sheet, with a code already in it if a link brought one. */
  const [code, setCode] = useState<string | null>(null);
  const [step, setStep] = useState<'plan' | 'join' | null>(null);

  useEffect(() => {
    const on = Phone.addListener('appUrlOpen', ({ url }) => { const c = readCode(url); if (c) { setCode(c); setStep('join'); } });
    return () => { on.then((h) => h.remove(), () => {}); };
  }, []);

  if (account.phase === 'loading' && account.now !== EXAMPLE) return <Cover><p>Unpacking...</p></Cover>;
  const go = (id: string) => { setPlanning(false); account.open(id); location.hash = 'trip'; scrollTo(0, 0); };
  const plan = () => { setPlanning(true); scrollTo(0, 0); };
  const joinBox = account.me && code !== null && <JoinBox key={code} account={account} first={code} close={() => { setCode(null); setStep(null); }} />;

  if (account.me && planning) return <Page ground="#ffb3c6"><NewTrip create={async (...x) => { await account.create(...x); setPlanning(false); location.hash = 'trip'; scrollTo(0, 0); }} cancel={() => setPlanning(false)} />{joinBox}</Page>;
  if (account.now) return <OpenTrip key={account.now} id={account.now} account={account} go={go} plan={plan} join={() => setCode('')}>{joinBox}</OpenTrip>;
  if (account.me) return <Page ground="#ffb3c6"><You account={account} plan={plan} join={() => setCode('')} go={go} />{joinBox}</Page>;

  if (step) return (
    <Cover title="First, you">
      <Who go={step === 'plan' ? 'Start planning' : 'Next'} cancel={() => setStep(null)} save={async (n, f) => { await account.start(n, f); if (step === 'plan') setPlanning(true); else setCode((c) => c ?? ''); }} />
    </Cover>
  );
  return (
    <Cover title="Wayletter">
      <p>Plan your trip to Japan, on your own or with everyone who's coming.</p>
      <div className="welcome"><button className="pill red" onClick={() => setStep('plan')}>Plan a trip</button><button className="pill plain" onClick={() => setStep('join')}>I have an invite</button><button className="link" onClick={() => go(EXAMPLE)}>See an example trip</button></div>
    </Cover>
  );
}

function OpenTrip({ id, account, go, plan, join, children }: { id: string; account: Accounts; go: (id: string) => void; plan: () => void; join: () => void; children: ReactNode }) {
  const store = useTrip(id);
  const { state, oops, setOops, away } = store;
  const [tab, setTab] = useState<Tab>(tabNow);
  const [city, setCity] = useState<{ city: string; day?: string | null } | null>(null);
  const [editing, setEditing] = useState<Booking | 'new' | Blank | null>(null);
  const [settings, setSettings] = useState(false);
  const [box, setBox] = useState<'look' | 'people' | null>(null);
  const example = id === EXAMPLE;
  const me = example ? 'a' : account.me?.id ?? '';
  const look = lookOf(state.phase === 'ready' ? state.data.trip.look : account.trips.find((t) => t.id === id)?.look);
  const ground = { trip: look.sky, places: '#fffaf2', money: look.tab, mail: '#ffc629', you: look.sky }[tab];
  useClock(ground);

  useEffect(() => { const f = () => setTab(tabNow()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => { scrollTo(0, 0); }, [tab]);
  useEffect(() => { if (!oops) return; const t = setTimeout(() => setOops(''), 6000); return () => clearTimeout(t); }, [oops, setOops]);
  // The list of trips shows titles, dates and people too, so keep it fresh.
  useEffect(() => { if (tab === 'you' && !example) account.refresh(); }, [tab]);

  if (state.phase === 'loading') return <Cover look={look}><p>Unpacking...</p></Cover>;
  if (state.phase === 'gone') return <Cover title="It's gone"><p>This trip was deleted, or you're not on it any more.</p><button className="pill red" onClick={() => account.left(id)}>My trips</button></Cover>;
  if (state.phase !== 'ready') return <Cover look={look}><p>Can't reach the trip right now.</p><div className="row"><button className="pill red" onClick={store.load}>Try again</button><button className="link" onClick={() => account.open('')}>My trips</button></div></Cover>;

  const { trip, people, mail, address } = state.data;
  if ((!trip.ready && !trip.stops.length) || settings) return <Page ground="#ffb3c6"><Setup trip={trip} edit={store.edit} done={() => { setSettings(false); scrollTo(0, 0); }} /></Page>;

  const to = (t: Tab, at: { city: string; day?: string | null } | null = null) => { setCity(at); location.hash = t; };
  const waiting = mail.filter((m) => m.status !== 'reading' && !m.filed).length;
  const tabs = TABS.filter(([t]) => t !== 'mail' || address);

  return (
    <div className="app" style={{ '--ground': ground, ...colors(look) } as CSSProperties}>
      <nav aria-label="Sections" className={`noren${{ trip: '', places: ' light', money: ' dark', mail: '', you: '' }[tab]}`}>
        <div>
          {tabs.map(([t, label]) => (
            <a key={t} href={`#${t}`} className={t === 'you' ? 'you-tab' : undefined} aria-label={t === 'you' ? 'You and your trips' : undefined} aria-current={tab === t ? 'page' : undefined}>
              {t === 'you' ? <Face face={account.me?.face ?? 'cat'} size={34} /> : label}{t === 'mail' && waiting > 0 && <i aria-label={`${waiting} waiting`}>{waiting}</i>}
            </a>
          ))}
        </div>
      </nav>
      {away && <p className="away">No connection. This is the copy on your phone.</p>}
      {tab === 'trip' && <TripScreen trip={trip} people={people} me={me} store={store} openBooking={setEditing} openPlaces={(c, day) => to('places', { city: c, day })} openSettings={() => setSettings(true)} openLook={() => setBox('look')} openPeople={() => setBox('people')} />}
      {tab === 'places' && <Suspense fallback={<p className="wrap">Unfolding the map...</p>}><Places trip={trip} me={me} edit={store.edit} startAt={city} openSettings={() => setSettings(true)} /></Suspense>}
      {tab === 'money' && <Money trip={trip} me={me} openBooking={setEditing} />}
      {tab === 'mail' && address && <MailScreen trip={trip} mail={mail} address={address} me={me} store={store} />}
      {tab === 'you' && <You account={account} plan={plan} join={join} go={go} />}
      {editing && <BookingForm people={trip.people} booking={editing === 'new' || 'blank' in editing ? null : editing} blank={editing !== 'new' && 'blank' in editing ? editing : undefined} me={me} edit={store.edit} close={() => setEditing(null)} />}
      {box === 'look' && <LookBox now={trip.look ?? 'blossom'} pick={(l) => store.edit([{ op: 'look', look: l }])} close={() => setBox(null)} />}
      {box === 'people' && (example ? <ExampleInvite start={() => { setBox(null); account.open(''); }} close={() => setBox(null)} /> : <PeopleBox id={id} title={trip.title} people={people} me={me} took={store.took} left={() => account.left(id)} close={() => setBox(null)} />)}
      {children}
      <div className="toast" role="status">{oops && <span>{oops}</span>}</div>
    </div>
  );
}

const ExampleInvite = ({ start, close }: { start: () => void; close: () => void }) => (
  <Box close={close} className="paper"><h2 className="box-title">Only an example</h2><p>Ana and Ben aren't real. Plan your own trip and you can invite anyone.</p><div className="row box-end"><button className="pill red" onClick={start}>Plan my own</button><button className="link" onClick={close}>Keep looking</button></div></Box>
);

function Page({ ground, children }: { ground: string; children: ReactNode }) {
  useClock(ground);
  return <div className="app" style={{ '--ground': ground, ...colors(LOOKS.blossom) } as CSSProperties}>{children}</div>;
}

function Cover({ children, title = 'Wayletter', look = LOOKS.blossom }: { children: ReactNode; title?: string; look?: (typeof LOOKS)['blossom'] }) {
  useClock(look.sky);
  return (
    <main className="cover" style={colors(look) as CSSProperties}>
      <div><h1>{title}</h1>{children}</div>
      <Scene svg={look.svg} />
    </main>
  );
}
