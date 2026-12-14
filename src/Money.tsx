import { useEffect, useState } from 'react';
import { whose, type Booking, type Trip } from '../shared/model';
import { count, dateOf, nights, short } from './dates';

const HOME = 'USD';
export const money = (n: number, c: string, digits = 0) => { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: c, maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n); } catch { return `${c} ${Math.round(n)}`; } };
const what = (b: Booking) => b.type === 'stay' ? `${b.to || 'Stay'}${b.end ? `, ${count(nights(dateOf(b.start), dateOf(b.end)), 'night')}` : ''}` : b.from && b.to ? `${b.from} to ${b.to}` : b.title;

export function Money({ trip, openBooking }: { trip: Trip; openBooking: (b: Booking | 'new') => void }) {
  const [each, setEach] = useState(false);
  const [rates, setRates] = useState<Record<string, number> | null>(null);
  const items = [...trip.bookings].sort((a, b) => a.start.localeCompare(b.start));
  const foreign = items.some((b) => b.price != null && b.currency !== HOME);

  useEffect(() => {
    if (foreign && !rates) fetch(`https://api.frankfurter.dev/v1/latest?base=${HOME}`).then((r) => r.json()).then((r) => setRates(r.rates ?? {}), () => setRates({}));
  }, [foreign, rates]);

  const usd = (b: Booking) => (b.price == null ? null : b.currency === HOME ? b.price : rates?.[b.currency] ? b.price / rates[b.currency] : null);
  const k = each ? 2 : 1;
  const total = items.reduce((n, b) => n + (usd(b) ?? 0), 0) / k;
  const left = items.filter((b) => b.price != null && usd(b) == null && rates);

  return (
    <main className="money">
      <div className="receipt">
        <h1>So far</h1>
        <div className="total d">{money(total, HOME)}</div>
        <button className="pill yellow" onClick={() => setEach(!each)}>{each ? 'Show for both' : 'Split it in two'}</button>
        <ul>
          {items.map((b) => {
            const u = usd(b);
            return (
              <li key={b.id}><button onClick={() => openBooking(b)}>
                <span><b>{what(b)}</b><small>{[whose(b) === 'both' ? '' : trip.people[whose(b) as 'a' | 'b'], b.type !== 'stay' || b.title !== b.to ? b.title : '', short(b.start), b.currency !== HOME && b.price != null ? money(b.price / k, b.currency) : ''].filter(Boolean).join(', ')}</small></span>
                <span className="d">{b.price == null ? '?' : u == null ? money(b.price / k, b.currency) : money(u / k, HOME)}</span>
              </button></li>
            );
          })}
        </ul>
        {!items.length && <p>Nothing booked yet.</p>}
        {items.some((b) => b.price == null) && <p>Tap a "?" to fill in its price. A round trip may have its whole price on the first flight.</p>}
        {left.length > 0 && <p>{left.length === 1 ? 'One price' : 'Some prices'} couldn't be turned into dollars and {left.length === 1 ? "isn't" : "aren't"} in the total.</p>}
        {foreign && rates && left.length === 0 && <p>Other currencies use the latest bank rate.</p>}
        <svg className="tear" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true"><path d={'M0 20' + Array.from({ length: 20 }, (_, i) => `L${i * 20 + 10} 6L${i * 20 + 20} 20`).join('') + 'Z'} /></svg>
      </div>
      <button className="pill ink" onClick={() => openBooking('new')}>Add a booking</button>
    </main>
  );
}
