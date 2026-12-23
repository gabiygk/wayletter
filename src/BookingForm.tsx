import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Booking, ridersOf, type Op, type Person, type Trip } from '../shared/model';
import { uid } from './api';

const KINDS = [['flight', 'Flight'], ['train', 'Train'], ['stay', 'Place to stay'], ['other', 'Something else']] as const;

/** Nights to fill, for a new place to stay. */
export type Blank = { blank: true; start: string; end: string; to: string };

/** The bank-rate service the Money page uses knows all of these. */
const MONEY = [['USD', 'US dollar'], ['JPY', 'Japanese yen'], ['EUR', 'Euro'], ['GBP', 'British pound'], ['CAD', 'Canadian dollar'], ['AUD', 'Australian dollar'], ['KRW', 'Korean won'], ['CNY', 'Chinese yuan'], ['HKD', 'Hong Kong dollar'], ['SGD', 'Singapore dollar'], ['THB', 'Thai baht'], ['CHF', 'Swiss franc'], ['BRL', 'Brazilian real'], ['MXN', 'Mexican peso'], ['INR', 'Indian rupee']];

export function BookingForm({ people, booking, blank, me, edit, close }: { people: Trip['people']; booking: Booking | null; blank?: Blank; me: Person; edit: (ops: Op[]) => Promise<boolean>; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<Booking['type']>(booking?.type ?? 'stay');
  const all = Object.keys(people), alone = all.length < 2;
  const [on, setOn] = useState<Person[]>(booking ? ridersOf(booking, people) : all);
  const [msg, setMsg] = useState('');
  const [sure, setSure] = useState(false);
  useEffect(() => { box.current?.showModal(); }, []);

  const stay = type === 'stay';
  const F = (name: string, label: string, value: string | number | null | undefined, more: Record<string, unknown> = {}): ReactNode => (
    <label>{label}<input id={`f-${name}`} name={name} defaultValue={value ?? ''} {...more} /></label>
  );
  const part = (w: string | null | undefined, time: boolean) => (w ? (time ? w.slice(11) : w.slice(0, 10)) : '');

  const save = (form: HTMLFormElement) => {
    if (!stay && !on.length) return setMsg("Pick who's going.");
    // On your own, a flight is yours, so it stays yours when someone joins later.
    const riders = stay ? undefined : alone ? (type === 'flight' ? me : 'both') : on.length === all.length ? 'both' : on.length === 1 ? on[0] : all.filter((p) => on.includes(p));
    const f = new FormData(form);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    const join = (d: string, t: string) => (d ? d + (t ? `T${t}` : '') : '');
    const r = Booking.safeParse({
      id: booking?.id ?? uid(), type, title: v('title'), from: v('from'), to: v('to'),
      start: join(v('d1'), v('t1')), end: join(v('d2') || (v('t2') ? v('d1') : ''), v('t2')) || null,
      details: v('details'), address: v('address'), ref: v('ref'),
      price: v('price') ? Number(v('price')) : null, currency: v('currency'), by: booking ? booking.by : me, at: booking?.at, for: riders,
    });
    if (!r.success) return setMsg('Check the dates and price.');
    if (stay && r.data.end && r.data.end.slice(0, 10) < r.data.start.slice(0, 10)) return setMsg('Check-out is before check-in.');
    edit([{ op: 'booking', item: r.data }]);
    close();
  };

  return (
    <dialog ref={box} onClose={close} onClick={(e) => { if (e.target === box.current) close(); }}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); save(e.currentTarget); }}>
        <h2>{booking ? 'Change booking' : blank ? 'Where will you sleep?' : 'Add a booking'}</h2>
        <label>What is it?<select id="f-type" value={type} onChange={(e) => setType(e.target.value as Booking['type'])}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        {!stay && !alone && <div role="group" aria-label="Who's going?"><b>Who's going?</b><div className="going">{all.map((p) => <button key={p} type="button" aria-pressed={on.includes(p)} onClick={() => setOn(on.includes(p) ? on.filter((x) => x !== p) : [...on, p])}>{people[p]}</button>)}</div></div>}
        {F('title', stay ? 'Name of the place' : type === 'flight' ? 'Airline and flight number' : type === 'train' ? 'Train' : 'Name', booking?.title, { required: true, maxLength: 120 })}
        <div className="two" key={type}>
          {!stay && F('from', type === 'flight' ? 'From (airport code)' : 'From', booking?.from, { maxLength: 80 })}
          {F('to', stay ? 'City' : type === 'flight' ? 'To (airport code)' : 'To', booking?.to ?? blank?.to, { maxLength: 80, required: stay })}
        </div>
        <div className="two">{F('d1', stay ? 'Check in' : 'Leaves', part(booking?.start ?? blank?.start, false), { type: 'date', required: true })}{F('t1', 'Time', part(booking?.start, true), { type: 'time' })}</div>
        <div className="two">{F('d2', stay ? 'Check out' : 'Arrives', part(booking?.end ?? blank?.end, false), { type: 'date', required: stay })}{F('t2', 'Time', part(booking?.end, true), { type: 'time' })}</div>
        {F('details', stay ? 'Notes' : 'Seats and notes', booking?.details, { maxLength: 400 })}
        {stay && F('address', 'Address', booking?.address, { maxLength: 200 })}
        {F('ref', 'Confirmation number', booking?.ref, { maxLength: 60 })}
        <div className="two">{F('price', alone ? 'Price' : "Total for everyone on it", booking?.price, { type: 'number', min: 0, step: 'any', inputMode: 'decimal' })}<label>Currency<select name="currency" defaultValue={booking?.currency ?? 'USD'}>{booking && !MONEY.some(([c]) => c === booking.currency) && <option>{booking.currency}</option>}{MONEY.map(([c, n]) => <option key={c} value={c}>{c}, {n}</option>)}</select></label></div>
        {msg && <p role="alert">{msg}</p>}
        <div className="row">
          <button className="pill red">Save</button><button type="button" className="link" onClick={close}>Never mind</button>
          {booking && <button type="button" className="link" onClick={() => { if (!sure) return setSure(true); edit([{ op: 'remove', list: 'bookings', id: booking.id }]); close(); }}>{sure ? 'Tap again to delete' : 'Delete'}</button>}
        </div>
      </form>
    </dialog>
  );
}
