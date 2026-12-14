import { useState } from 'react';
import { cityOf } from '../shared/catalog';
import { cancelledLater, cancels, findExisting, mailLog, mergeBooking, NO_DATE, whose, type LogRow, type FoundBooking, type MailItem, type Op, type Person, type Stop, type Trip } from '../shared/model';
import { findPlace, uid, type Store } from './api';
import { dateOf, monthDay, short, timeOf } from './dates';
import { money } from './Money';
import { stopFor } from './timeline';

/** Adds what an email found, updates a booking we already had, or removes a cancelled one. */
export async function acceptOps(trip: Trip, found: FoundBooking[]): Promise<Op[]> {
  const ops: Op[] = [];
  const stops: Stop[] = [...trip.stops];
  for (const { cancelled, ...b } of found) {
    if (cancelled) { for (const x of trip.bookings) if (cancels(b, x)) ops.push({ op: 'remove', list: 'bookings', id: x.id }); continue; }
    const old = findExisting(trip, b);
    const item = old ? mergeBooking(old, b) : b;
    ops.push({ op: 'booking', item });
    if (item.type === 'stay' && item.to && item.end && !stopFor(item, stops)) {
      const known = cityOf(item.to) ?? (await findPlace(`${item.to}, Japan`));
      const stop: Stop = { id: uid(), city: cityOf(item.to)?.name ?? item.to.slice(0, 60), start: dateOf(item.start), end: dateOf(item.end), lat: known?.lat ?? null, lng: known?.lng ?? null };
      stops.push(stop);
      ops.push({ op: 'stop', item: stop });
    }
  }
  return ops;
}

const line = (b: FoundBooking) => [
  b.start === NO_DATE ? null :
  b.type === 'stay' ? `${short(b.start)}${b.end ? ` to ${short(b.end)}` : ''}` : `${short(b.start)} ${timeOf(b.start)}`.trim(),
  b.type !== 'stay' && b.from && b.to && `${b.from} to ${b.to}`, b.details,
].filter(Boolean).join(', ');

export function MailCard({ item, mail, trip, store }: { item: MailItem; mail: MailItem[]; trip: Trip; store: Store }) {
  const gone = cancelledLater(mail);
  const keep = item.bookings.filter((b) => !gone.has(b.id));
  const allGone = item.status === 'ready' && !keep.length;
  const accept = async () => {
    const ops = await acceptOps(trip, keep);
    // Opening a cancellation also clears the confirmations it cancels, so they don't ask again.
    const off = item.bookings.filter((b) => b.cancelled);
    const clear = mail.filter((m) => m.id !== item.id && m.status === 'ready' && !m.filed && m.bookings.every((b) => !b.cancelled && off.some((c) => cancels(c, b))));
    // If saving fails, the booking is still in the log below, marked as not in the trip.
    await Promise.all([store.edit(ops), ...clear.map((m) => store.fileMail(m.id, 'out')), store.fileMail(item.id, 'in')]);
  };
  const [busy, setBusy] = useState(false);
  const to = item.who ? `, sent to ${trip.people[item.who]}` : '';
  const stuck = item.status === 'reading' && Date.now() - Date.parse(item.at) > 120_000;
  const title = item.status === 'gmail' ? 'Gmail wants a yes' : item.status === 'failed' || stuck ? "Couldn't read this one" : item.status === 'reading' ? 'Reading...' : null;
  return (
    <article className="letter">
      <svg className="flap" viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H300L150 64Z" /></svg><i className="seal" aria-hidden="true" />
      {title ? <h3>{title}</h3> : item.bookings.map((b) => {
        const old = findExisting(trip, b);
        return <div key={b.id}><h3>{b.cancelled ? `Cancelled: ${b.title}` : gone.has(b.id) ? `${b.title}, cancelled since` : old ? `Update: ${b.title}` : b.title}</h3><p>{line(b)}</p></div>;
      })}
      {item.status === 'gmail' && <p>This lets bookings be forwarded{item.who ? ` from ${trip.people[item.who]}'s Gmail` : ''}. Only say yes if one of you just set it up.{item.confirm?.code && <> Code: <b>{item.confirm.code}</b></>}</p>}
      <small>{item.subject}{to}</small>
      <div className="row">
        {item.status === 'ready' && !allGone && <button className="pill red" disabled={busy} onClick={async () => { setBusy(true); await accept(); setBusy(false); }}>{keep.every((b) => b.cancelled) ? 'Clear it' : 'Put it in'}</button>}
        {item.status === 'gmail' && item.confirm?.link && <a className="pill red" href={item.confirm.link} target="_blank" rel="noreferrer">Open Gmail</a>}
        {(item.status === 'failed' || stuck) && <button className="pill red" disabled={busy} onClick={async () => { setBusy(true); await store.retryMail(item.id); setBusy(false); }}>Try again</button>}
        {(item.status !== 'reading' || stuck) && <button className="link" onClick={() => (item.status === 'ready' ? store.fileMail(item.id, 'out') : store.dropMail(item.id))}>{item.status !== 'ready' ? 'Throw away' : allGone ? 'OK' : keep.every((b) => b.cancelled) ? 'Ignore it' : 'Leave it out'}</button>}
      </div>
    </article>
  );
}

/** The script with that person's address in it. vite.config.ts takes out the address from the file, so it never ends up in the public page. */
export const scriptFor = (address: string, p: Person) => __GMAIL_SCRIPT__.replace(/(MY_TRIP_ADDRESS = ')[^']*/, `$1${address.replace('@', `+${p}@`)}`);

export function MailScreen({ trip, mail, address, me, store }: { trip: Trip; mail: MailItem[]; address: string; me: Person; store: Store }) {
  const [owner, setOwner] = useState<Person>(me);
  const waiting = mail.filter((m) => !m.filed);
  const log = mailLog(trip, mail);
  return (
    <main className="wrap mail">
      <h1>Mail call</h1>
      <p className="lead">Booking emails from both of you end up here. Nothing joins the trip until one of you says yes, and you can change your mind below.</p>
      <div className="letters">
        {waiting.map((m) => <MailCard key={m.id} item={m} mail={mail} trip={trip} store={store} />)}
        {!waiting.length && <p className="big">No new mail. Go look at stickers.</p>}
      </div>
      {log.length > 0 && <>
        <h2>Every booking found</h2>
        <ul className="log">{log.map((r) => <Row key={r.booking.id} row={r} trip={trip} store={store} />)}</ul>
      </>}
      <h2>Where to send bookings</h2>
      {address ? (
        <>
          <div className="addresses">{(['a', 'b'] as const).map((p) => <Copy key={p} label={`${trip.people[p]} forwards to`} text={address.replace('@', `+${p}@`)} />)}</div>
          <h2>Let your Gmail do it</h2>
          <p>This little script finds the bookings already in your Gmail, sends them here, and checks again every hour. Each of you sets it up once, on a computer.</p>
          <div className="row who" role="group" aria-label="Whose Gmail">{(['a', 'b'] as const).map((p) => <button key={p} className={`pill ${p === owner ? 'ink' : 'plain'}`} aria-pressed={p === owner} onClick={() => setOwner(p)}>{trip.people[p]}'s script</button>)}</div>
          <ol>
            <li>Open <a href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">a new Google script</a>, signed in to {trip.people[owner]}'s Gmail. Delete what's in it.</li>
            <li>Copy this, paste it in and save. {trip.people[owner]}'s address is already filled in.<Copy key={owner} label={`${trip.people[owner]}'s script`} text={scriptFor(address, owner)} say="Ready to paste" />
              <details key={`${owner}-all`}><summary>Read the script</summary><pre tabIndex={0}>{scriptFor(address, owner)}</pre></details></li>
            <li>Next to Run, choose "preview" and click Run. Google warns that the app isn't verified, because it's your own script. Click Advanced, then "Go to", and allow it. You'll see a list of emails, and nothing is sent yet.</li>
            <li>If the list looks right, choose "start" and click Run. The bookings show up on this page.</li>
          </ol>
        </>
      ) : <p>Email isn't hooked up yet. The setup guide (docs/SETUP.md) has the steps. Until then, use "Add a booking" at the bottom of the Trip page.</p>}
    </main>
  );
}

function Row({ row: { booking: b, inTrip, cancelled }, trip, store }: { row: LogRow; trip: Trip; store: Store }) {
  const [busy, setBusy] = useState(false);
  const flip = async () => {
    setBusy(true);
    await store.edit(inTrip ? [{ op: 'remove', list: 'bookings', id: inTrip.id }] : await acceptOps(trip, [{ ...b, cancelled: false }]));
    setBusy(false);
  };
  const who = whose(inTrip ?? b);
  const facts = [who !== 'both' && trip.people[who], b.end && dateOf(b.end) !== dateOf(b.start) && b.type === 'stay' ? `${monthDay(b.start)} to ${monthDay(b.end)}` : `${monthDay(b.start)} ${timeOf(b.start)}`.trim(),
    b.type === 'stay' ? b.to : b.from && b.to && `${b.from} to ${b.to}`, b.price != null && money(b.price, b.currency)].filter(Boolean).join(', ');
  return (
    <li className={inTrip ? 'in' : ''}>
      <div><h3>{b.title}</h3><p>{facts}</p><small>{[cancelled && 'Cancelled by email', inTrip ? 'In the trip' : 'Not in the trip'].filter(Boolean).join('. ')}</small></div>
      <button className={`pill ${inTrip ? 'ink' : 'red'}`} disabled={busy} aria-label={`${inTrip ? 'Take out' : 'Put in'} ${b.title}`} onClick={flip}>{inTrip ? 'Take out' : 'Put in'}</button>
    </li>
  );
}

function Copy({ label, text, say }: { label: string; text: string; say?: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="copy"><div><b>{label}</b>{say ? <span>{say}</span> : <code>{text}</code>}</div>
      <button className="pill ink" onClick={() => navigator.clipboard.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 2000); }, () => {})}>{done ? 'Copied' : 'Copy'}</button></div>
  );
}
