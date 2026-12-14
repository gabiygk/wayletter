import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { cancelledLater, cancels, applyOps, cleanFound, emptyTrip, mailLog, NO_DATE, nothingNew, type FoundBooking, type MailItem } from '../shared/model';
import { acceptOps, MailCard } from '../src/Mail';

const raw = { type: 'stay' as const, cancelled: false, title: 'Sample Kanko Hotel', from: '', to: 'Shintoku', start: '2027-03-25', end: '2027-03-26', details: '', address: '', ref: '4411.222.333', price: 100, currency: 'USD', travelers: null };
const got = (x: object, id = 'm') => cleanFound({ is_booking: true, bookings: [{ ...raw, ...x }] }, id, 'a')[0];
const item = (id: string, ...bookings: FoundBooking[]): MailItem => ({ id, at: '2026-12-14T12:00:00Z', who: 'a', from: 'x', subject: id, status: 'ready', bookings });
const plain = ({ cancelled: _, ...b }: FoundBooking) => b;
const html = (i: MailItem, mail: MailItem[]) => renderToStaticMarkup(<MailCard item={i} mail={mail} trip={{ ...emptyTrip(), people: { a: 'Ana', b: 'Ben' } }} store={{} as never} />);

it('keeps a cancellation that has no dates, but not a booking without dates', () => {
  expect(got({ cancelled: true, start: '' }).start).toBe(NO_DATE);
  expect(got({ start: 'TBD' })).toBeUndefined();
});
it('matches a cancellation to its booking, and nothing else', () => {
  const b = got({});
  expect(cancels(got({ cancelled: true, start: '', ref: '4411222333' }), b)).toBe(true);
  expect(cancels(got({ cancelled: true, start: '', ref: '' }), b)).toBe(true);
  expect(cancels(got({ cancelled: true, ref: '999' }), b)).toBe(false); // booked again under a new number
  expect(cancels(got({ cancelled: true, title: 'Other', ref: '', start: '' }), b)).toBe(false);
  const leg = (from: string, to: string, start: string, cancelled = false) => got({ type: 'flight', title: 'United', from, to, start, ref: 'ABC123', cancelled });
  expect(cancels(leg('SFO', 'HND', '2027-03-20', true), leg('HND', 'SFO', '2027-03-30'))).toBe(false);
  expect(cancels(leg('SFO', 'HND', '', true), leg('HND', 'SFO', '2027-03-30'))).toBe(false);
  expect(cancels(leg('SFO', 'HND', '', true), leg('SFO', 'HND', '2027-03-20'))).toBe(true);
});
it('never offers to add a hotel that another email cancels', () => {
  const yes = item('yes', got({}, 'yes')), off = item('off', got({ cancelled: true, start: '' }, 'off')), other = item('other', got({ title: 'Other Inn', ref: '7' }, 'other'));
  for (const mail of [[off, yes, other], [yes, off, other]]) {
    expect([...cancelledLater(mail)]).toEqual([yes.bookings[0].id]);
    expect(html(yes, mail)).toContain('cancelled since');
    expect(html(yes, mail)).not.toContain('Put it in');
    expect(html(off, mail)).toContain('Clear it');
    expect(html(off, mail)).not.toMatch(/2000|Sat 1/);
    expect(html(other, mail)).toContain('Put it in');
  }
});
it('takes a cancelled hotel out of the trip', async () => {
  const trip = { ...emptyTrip(), bookings: [plain(got({}, 'in')), plain(got({ title: 'Other Inn', ref: '7' }, 'keep'))] };
  expect(await acceptOps(trip, [got({ cancelled: true, start: '' })])).toEqual([{ op: 'remove', list: 'bookings', id: trip.bookings[0].id }]);
});
it('keeps every answered booking in the log, to put in or take out', async () => {
  const yes = { ...item('yes', got({}, 'yes')), filed: 'in' as const }, again = { ...item('again', got({ price: 120 }, 'again')), at: '2026-12-15T12:00:00Z', filed: 'in' as const };
  const no = { ...item('no', got({ title: 'Other Inn', ref: '7', start: '2027-03-20' }, 'no')), filed: 'out' as const };
  const off = { ...item('off', got({ title: 'Other Inn', ref: '7', cancelled: true, start: '' }, 'off')), filed: 'in' as const };
  const mail = [again, yes, no, off, item('new', got({ title: 'Waiting', ref: '8' }, 'new'))];
  let trip = { ...emptyTrip(), stops: [{ id: 's', city: 'Shintoku', start: '2027-03-19', end: '2027-03-27', lat: 1, lng: 1 }], bookings: [plain(got({}, 'yes'))] };
  const see = () => mailLog(trip, mail).map((r) => [r.booking.title, !!r.inTrip, r.cancelled]);
  expect(see()).toEqual([['Other Inn', false, true], ['Sample Kanko Hotel', true, false]]);
  const [other, kanko] = mailLog(trip, mail);
  expect(kanko.booking.price).toBe(120);
  trip = applyOps(trip, [{ op: 'remove', list: 'bookings', id: kanko.inTrip!.id }]) as typeof trip;
  expect(see()[1][1]).toBe(false);
  for (const r of [kanko, other]) trip = applyOps(trip, await acceptOps(trip, [{ ...r.booking, cancelled: false }])) as typeof trip;
  expect(see().map((r) => r[1])).toEqual([true, true]);
  expect(trip.bookings.length).toBe(2);
  expect(mailLog(trip, [no, { ...off, filed: 'out' as const }])[0].cancelled).toBe(false);
});
it('does not ask about an email that says nothing new', () => {
  const trip = { ...emptyTrip(), bookings: [plain(got({}))] };
  expect(nothingNew(trip, [got({}, 'x')])).toBe(true);
  expect(nothingNew(trip, [got({ end: '2027-03-28' }, 'x')])).toBe(false);
  expect(nothingNew(trip, [got({ cancelled: true }, 'x')])).toBe(false);
  expect(nothingNew(trip, [got({ title: 'New', ref: '5' }, 'x')])).toBe(false);
});
