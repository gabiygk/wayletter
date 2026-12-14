import { describe, expect, it } from 'vitest';
import { htmlToText, readIncoming } from '../netlify/lib/email';
import { isMapsUrl, parseMapsUrl } from '../netlify/lib/places';
import { applyOps, cleanFound, emptyTrip, findExisting, mergeBooking, Ops, type Booking, type Trip } from '../shared/model';
import { demoTrip } from '../src/demo';
import { acceptOps } from '../src/Mail';
import { timeline, tripDays } from '../src/timeline';

const book = (x: Partial<Booking>): Booking => ({ id: 'x', type: 'stay', title: 'Inn', from: '', to: '', start: '2027-03-25', end: null, details: '', address: '', ref: '', price: null, currency: 'USD', by: null, ...x });
const line = (t: Trip) => timeline(t).map((r) => (r.kind === 'stop' ? r.stop.city : r.kind === 'gap' ? `gap ${r.from}-${r.to}` : `${r.label} ${r.leg.from}-${r.leg.to}`));

describe('timeline', () => {
  it('puts the trip in order and points out the missing train', () => {
    expect(line(demoTrip)).toEqual(['Fly out SFO-HND', 'Tokyo', 'Train Tokyo-Nagano', 'Nagano', 'gap Nagano-Tokyo', 'Tokyo', 'Fly home HND-SFO']);
  });
  it('drops the gap once a train is booked, and ignores day trips', () => {
    const t = book({ id: 't', type: 'train', from: 'Nagano', to: 'Tokyo', start: '2027-03-28T09:00' });
    expect(line({ ...demoTrip, bookings: [...demoTrip.bookings, t] }).some((x) => x.startsWith('gap'))).toBe(false);
    expect(line({ ...demoTrip, bookings: [...demoTrip.bookings, { ...t, start: '2027-03-26T09:00' }] }).some((x) => x.startsWith('gap'))).toBe(true);
  });
  it('gives each stay to the right visit', () => {
    const stops = timeline(demoTrip).filter((r) => r.kind === 'stop');
    expect(stops.map((s) => s.stays.map((b) => b.title))).toEqual([['Sample Hotel Asakusa'], ['Sample Ryokan Zenkojimae'], ['Sample Hotel Shibuya']]);
    expect(stops.map((s) => s.again)).toEqual([false, false, true]);
  });
  it('never loses a booking', () => {
    const t = { ...demoTrip, bookings: [...demoTrip.bookings, book({ id: 'far', to: 'Kyoto', start: '2027-05-01', end: '2027-05-02' })] };
    expect(timeline(t).flatMap((r) => (r.kind === 'leg' ? [r.leg.id] : r.kind === 'stop' ? r.stays.map((s) => s.id) : [])).sort()).toEqual(t.bookings.map((b) => b.id).sort());
  });
  it('lists every day with its city', () => {
    const d = tripDays(demoTrip.stops);
    expect(d.length).toBe(12);
    expect(d.find((x) => x.date === '2027-03-25')?.city).toBe('Nagano');
  });
});

describe('edits', () => {
  it('keeps both people’s changes', () => {
    const p = { ...demoTrip.places[0] };
    const t = applyOps(applyOps(emptyTrip(), [{ op: 'place', item: p }]), [{ op: 'place', item: { ...p, id: 'other' } }]);
    expect(t.places.length).toBe(2);
  });
  it('refuses nonsense', () => {
    expect(Ops.safeParse([{ op: 'booking', item: { ...book({}), start: 'soon' } }]).success).toBe(false);
    expect(Ops.safeParse([{ op: 'remove', list: 'people', id: 'a' }]).success).toBe(false);
  });
});

describe('email', () => {
  it('knows who forwarded it', () => {
    const r = readIncoming({ envelope: { to: 'abc+b@cloudmailin.net' }, headers: { subject: 'Hi', from: 'x@booking.com' }, plain: '', html: '<style>a{}</style><p>Check&nbsp;in</p><td>15:00</td>' });
    expect(r.who).toBe('b');
    expect(r.raw.body).toContain('Check in');
    expect(r.raw.body).not.toContain('a{}');
  });
  it('turns html into readable lines', () => expect(htmlToText('<div>A &amp; B</div><div>&#165;100</div>')).toBe('A & B\n¥100'));
  it('finds the Gmail confirmation, and only trusts Google links', () => {
    const mail = (from: string) => readIncoming({ envelope: { to: 'abc+a@x.net' }, headers: { from, subject: '(#123456789) Gmail Forwarding Confirmation' }, plain: 'go https://evil.example/x or https://mail-settings.google.com/mail/vf-abc' });
    expect(mail('Gmail Team <forwarding-noreply@google.com>').confirm).toEqual({ code: '123456789', link: 'https://mail-settings.google.com/mail/vf-abc' });
    expect(mail('someone@evil.example').confirm).toBeUndefined();
  });
  it('drops bookings without a real date', () => {
    const f = { type: 'stay' as const, cancelled: false, title: 'Inn', from: '', to: 'Nagano', start: '2027-03-25 15:00:00', end: null, details: '', address: '', ref: '', price: 9, currency: 'yen', travelers: null };
    expect(cleanFound({ is_booking: true, bookings: [f, { ...f, start: 'TBD' }] }, 'm', 'a').map((b) => b.start)).toEqual(['2027-03-25T15:00']);
  });
  it('updates instead of duplicating, and keeps the price', async () => {
    const old = demoTrip.bookings[0];
    const next = { ...old, id: 'new', details: 'Seats 1A and 1B', price: null };
    expect(findExisting(demoTrip, next)?.id).toBe('b1');
    expect(mergeBooking(old, next)).toMatchObject({ id: 'b1', price: 2480, details: 'Seats 1A and 1B' });
    expect(await acceptOps(demoTrip, [{ ...next, cancelled: true }])).toEqual([{ op: 'remove', list: 'bookings', id: 'b1' }]);
  });
  it('adds the city when a hotel is somewhere new', async () => {
    const ops = await acceptOps(emptyTrip(), [{ ...book({ to: 'Kyoto', end: '2027-03-27' }), cancelled: false }]);
    expect(ops.find((o) => o.op === 'stop')).toMatchObject({ item: { city: 'Kyoto', start: '2027-03-25', end: '2027-03-27' } });
  });
});

describe('map links', () => {
  it('reads a Google Maps link', () => {
    expect(parseMapsUrl('https://www.google.com/maps/place/Senso-ji/@35.71,139.79,17z/data=!3d35.7147!4d139.7966')).toEqual({ name: 'Senso-ji', lat: 35.7147, lng: 139.7966 });
  });
  it('refuses other sites', () => {
    expect(isMapsUrl('https://maps.app.goo.gl/abc')).toBe(true);
    for (const u of ['https://google.com.evil.example/maps', 'http://169.254.169.254/', 'http://maps.app.goo.gl/x']) expect(isMapsUrl(u)).toBe(false);
  });
});
