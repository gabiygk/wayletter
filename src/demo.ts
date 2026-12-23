import type { Member } from '../shared/account';
import type { Booking, MailItem, Trip } from '../shared/model';

/** The made-up example trip. Nothing here is saved. */
const b = (x: Partial<Booking> & Pick<Booking, 'id' | 'type' | 'title' | 'start'>): Booking => ({ from: '', to: '', end: null, details: '', address: '', ref: '', price: null, currency: 'USD', by: 'a', ...x });
export const demoPeople: Member[] = [{ id: 'a', name: 'Ana', face: 'cat', owner: true }, { id: 'b', name: 'Ben', face: 'fox', owner: false }];
export const demoTrip: Trip = {
  title: 'Japan in March', people: { a: 'Ana', b: 'Ben' }, ready: true,
  stops: [
    { id: 's1', city: 'Tokyo', start: '2027-03-21', end: '2027-03-25', lat: 35.6812, lng: 139.7671 },
    { id: 's2', city: 'Nagano', start: '2027-03-25', end: '2027-03-28', lat: 36.6431, lng: 138.1887 },
    { id: 's3', city: 'Tokyo', start: '2027-03-28', end: '2027-03-30', lat: 35.6812, lng: 139.7671 },
  ],
  bookings: [
    b({ id: 'b1', type: 'flight', title: 'United', from: 'SFO', to: 'HND', start: '2027-03-20T11:00', end: '2027-03-21T14:30', details: 'Seats 34A and 34B', ref: 'SAMPLE', price: 2480, for: 'both' }),
    b({ id: 'b2', type: 'stay', title: 'Sample Hotel Asakusa', to: 'Tokyo', start: '2027-03-21T15:00', end: '2027-03-25', price: 820, at: { lat: 35.7119, lng: 139.7936, exact: true, q: 'Sample Hotel Asakusa||Tokyo' } }),
    b({ id: 'b3', type: 'train', title: 'Shinkansen', from: 'Tokyo', to: 'Nagano', start: '2027-03-25T10:20', end: '2027-03-25T11:45', details: 'Car 7, seats 12D and 12E', price: 17000, currency: 'JPY' }),
    b({ id: 'b4', type: 'stay', title: 'Sample Ryokan Zenkojimae', to: 'Nagano', start: '2027-03-25', end: '2027-03-28', details: 'Dinner included', price: 690, by: 'b', at: { lat: 36.6588, lng: 138.1872, exact: true, q: 'Sample Ryokan Zenkojimae||Nagano' } }),
    b({ id: 'b5', type: 'stay', title: 'Sample Hotel Shibuya', to: 'Tokyo', start: '2027-03-28T15:00', end: '2027-03-30', price: 430, by: 'b', at: { lat: 35.6594, lng: 139.7036, exact: true, q: 'Sample Hotel Shibuya||Tokyo' } }),
    b({ id: 'b6', type: 'flight', title: 'United', from: 'HND', to: 'SFO', start: '2027-03-30T16:40', end: '2027-03-30T10:05', ref: 'SAMPLE', for: 'both' }),
  ],
  places: [
    { id: 'p1', name: 'Senso-ji', why: 'Temple in Asakusa, calmest early or after dark', city: 'Tokyo', art: 'lantern', day: '2027-03-22', lat: 35.7148, lng: 139.7967, by: 'a' },
    { id: 'p2', name: 'Yanaka Ginza', why: 'Old shopping street with snacks and cats', city: 'Tokyo', art: 'cat', day: '2027-03-22', lat: 35.7276, lng: 139.7656, by: 'b' },
    { id: 'p3', name: 'Jigokudani Monkey Park', why: 'Macaques bathing in a hot spring', city: 'Nagano', art: 'monkey', day: '2027-03-26', lat: 36.7327, lng: 138.4622, by: 'a' },
    { id: 'p4', name: 'Ginza Itoya', why: 'Twelve floors of paper and pens', city: 'Tokyo', art: 'pencil', day: '2027-03-23', lat: 35.6733, lng: 139.7672, by: 'a' },
    { id: 'p5', name: 'Golden Gai', why: 'Tiny bars down narrow lanes', city: 'Tokyo', art: 'beer', day: '2027-03-23', lat: 35.6941, lng: 139.7048, by: 'b' },
    { id: 'p6', name: 'Zenko-ji', why: 'Big old temple at the top of the main street', city: 'Nagano', art: 'temple', day: '2027-03-25', lat: 36.6617, lng: 138.1877, by: 'b' },
  ],
  notes: [
    { id: 'n1', stop: 's1', text: 'Matcha KitKats from Don Quijote', done: true },
    { id: 'n2', stop: 's1', text: 'Sunscreen', done: false },
    { id: 'n3', stop: 's1', text: 'Good nail clippers', done: false },
    { id: 'n4', stop: 's1', page: 'w2', text: 'Tea for Mom', done: false },
  ],
  pages: [{ id: 's1', stop: 's1', title: "Ana's wish list" }, { id: 'w2', stop: 's1', title: "Ben's wish list" }],
};
export const demoMail: MailItem[] = [{
  id: 'm1', at: '2026-12-14T17:00:00Z', who: 'a', from: 'United', subject: 'Your seats', status: 'ready',
  bookings: [{ ...demoTrip.bookings[5], id: 'm1-0', details: 'Seats 31A and 31B', cancelled: false }],
}, ...([['m2', 3, 'b'], ['m3', 2, 'a'], ['m4', 1, 'a']] as const).map(([id, n, who]): MailItem => ({
  id, at: '2026-12-10T17:00:00Z', who, from: 'Booking', subject: 'Confirmed', status: 'ready', filed: 'in',
  bookings: [{ ...demoTrip.bookings[n], cancelled: false }],
}))];
