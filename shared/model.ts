import { z } from 'zod';

/** Dates are plain local strings ("2027-03-25" or "2027-03-25T10:20"): a train leaves at 10:20 Japan time wherever you are. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const when = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/);
const id = z.string().min(1).max(60);
const text = (max: number) => z.string().trim().max(max);

export const Person = z.enum(['a', 'b']);
export type Person = z.infer<typeof Person>;

export const Stop = z.object({
  id,
  city: text(60).min(1),
  start: day,
  end: day,
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
}).refine((s) => s.end >= s.start, 'A stop has to end after it starts');
export type Stop = z.infer<typeof Stop>;

/** Where a hotel is on the map. `q` is what was looked up, so a changed hotel gets looked up again. `exact` is false when only the town was found. */
export const Spot = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), exact: z.boolean(), q: z.string().max(420) });
export type Spot = z.infer<typeof Spot>;

export const BOOKING_TYPES = ['flight', 'train', 'stay', 'other'] as const;
export const Booking = z.object({
  id,
  type: z.enum(BOOKING_TYPES),
  /** Hotel, airline, or train name. */
  title: text(120),
  from: text(80),
  to: text(80),
  start: when,
  end: when.nullable(),
  /** Seats, car number, dinner time... */
  details: text(400),
  address: text(200),
  ref: text(60),
  price: z.number().min(0).max(1e9).nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  by: Person.nullable(),
  at: Spot.optional(),
  /** Who is on it. Left out on older bookings; ask `whose`. */
  for: z.enum(['a', 'b', 'both']).optional(),
});
export type Booking = z.infer<typeof Booking>;
export type Whose = Person | 'both';

/** Hotels and trains are for both of you. A flight belongs to whoever's email it came from, unless it says otherwise. */
export const whose = (b: Booking): Whose =>
  b.for ?? (b.type !== 'flight' || /\b(2|two) (adults|passengers|travell?ers|people|seats)\b/i.test(b.details) ? 'both' : b.by ?? 'both');
export const isFor = (b: Booking, p: Person) => whose(b) === 'both' || whose(b) === p;
/** One is only yours and the other only theirs. */
const apart = (a: Booking, b: Booking) => whose(a) !== 'both' && whose(b) !== 'both' && whose(a) !== whose(b);

export const Place = z.object({
  id,
  name: text(120).min(1),
  why: text(240),
  city: text(60),
  art: text(20),
  /** null means "any time". */
  day: day.nullable(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  by: Person.nullable(),
});
export type Place = z.infer<typeof Place>;

export const Trip = z.object({
  title: text(60),
  people: z.object({ a: text(30), b: text(30) }),
  ready: z.boolean(),
  stops: z.array(Stop).max(40),
  bookings: z.array(Booking).max(200),
  places: z.array(Place).max(500),
});
export type Trip = z.infer<typeof Trip>;

export const emptyTrip = (): Trip => ({ title: 'Japan', people: { a: '', b: '' }, ready: false, stops: [], bookings: [], places: [] });

/** Edits are sent as small steps, so two people editing at once don't wipe out each other's changes. */
export const Op = z.discriminatedUnion('op', [
  z.object({ op: z.literal('trip'), title: text(60).min(1), people: z.object({ a: text(30).min(1), b: text(30).min(1) }) }),
  z.object({ op: z.literal('stop'), item: Stop }),
  z.object({ op: z.literal('booking'), item: Booking }),
  z.object({ op: z.literal('place'), item: Place }),
  z.object({ op: z.literal('spot'), id, at: Spot }),
  z.object({ op: z.literal('remove'), list: z.enum(['stops', 'bookings', 'places']), id }),
]);
export type Op = z.infer<typeof Op>;
export const Ops = z.array(Op).min(1).max(60);

const put = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export function applyOps(trip: Trip, ops: Op[]): Trip {
  return ops.reduce((t, o): Trip => {
    switch (o.op) {
      case 'trip': return { ...t, title: o.title, people: o.people, ready: true };
      case 'stop': return { ...t, stops: put(t.stops, o.item).sort((a, b) => a.start.localeCompare(b.start)) };
      case 'booking': return { ...t, bookings: put(t.bookings, o.item) };
      case 'spot': return { ...t, bookings: t.bookings.map((b) => (b.id === o.id ? { ...b, at: o.at } : b)) };
      case 'place': return { ...t, places: put(t.places, o.item) };
      case 'remove': return { ...t, [o.list]: (t[o.list] as { id: string }[]).filter((x) => x.id !== o.id) };
    }
  }, trip);
}

/** What the email reader pulls out of one message. */
export const Found = z.object({
  is_booking: z.boolean().describe('True only if this email confirms, changes or cancels a real travel booking. False for ads, surveys, receipts for other things, and check-in reminders that add nothing.'),
  bookings: z.array(z.object({
    type: z.enum(BOOKING_TYPES),
    cancelled: z.boolean().describe('True if the email says this booking is cancelled'),
    title: z.string().describe('Hotel name, airline and flight number, or train name and number'),
    from: z.string().describe('Flights: 3-letter airport code. Trains: city or station in English. Empty for stays.'),
    to: z.string().describe('Flights: 3-letter airport code. Trains: city or station in English. Stays: the city in English.'),
    start: z.string().describe('Local departure or check-in, as YYYY-MM-DDTHH:MM, or YYYY-MM-DD if no time is given'),
    end: z.string().nullable().describe('Local arrival or check-out in the same format, or null if not given'),
    details: z.string().describe('Short: seats, car number, room type, dinner time. Empty if nothing useful.'),
    address: z.string().describe('Street address for stays, else empty'),
    ref: z.string().describe('Confirmation number, else empty'),
    price: z.number().nullable().describe('Total for all travellers in this booking. If one total covers several bookings, put it on the first and null on the rest. Null if not stated.'),
    currency: z.string().describe('Three-letter currency code such as USD or JPY'),
    travelers: z.number().nullable().describe('How many people this booking is for, if the email names or counts them, else null'),
  })),
});
export type Found = z.infer<typeof Found>;

export type MailItem = {
  id: string;
  at: string;
  who: Person | null;
  from: string;
  subject: string;
  status: 'reading' | 'ready' | 'failed' | 'gmail';
  bookings: FoundBooking[];
  /** Set once someone has answered the card. It then lives in the log. */
  filed?: 'in' | 'out';
  /** Recognizes the same email if it's sent twice. */
  print?: string;
  /** Gmail asks the new address to confirm before it will forward anything. */
  confirm?: { code: string; link: string };
};
export type FoundBooking = Booking & { cancelled: boolean };

/** Turn the reader's loose answer into valid bookings; drop anything without a usable date. */
export function cleanFound(found: Found, mailId: string, who: Person | null): FoundBooking[] {
  if (!found.is_booking) return [];
  return found.bookings.flatMap((b, i) => {
    const cur = b.currency.trim().toUpperCase();
    const r = Booking.safeParse({
      id: `${mailId}-${i}`.slice(-60), type: b.type, title: b.title.slice(0, 120), from: b.from.slice(0, 80), to: b.to.slice(0, 80),
      start: tidyDate(b.start) || (b.cancelled ? NO_DATE : ''), end: b.end ? tidyDate(b.end) : null,
      details: b.details.slice(0, 400), address: b.address.slice(0, 200), ref: b.ref.slice(0, 60),
      price: b.price, currency: /^[A-Z]{3}$/.test(cur) ? cur : 'USD', by: who,
      ...(b.type === 'flight' && { for: (b.travelers ?? 1) > 1 ? 'both' : who ?? 'both' }),
    });
    return r.success ? [{ ...r.data, cancelled: b.cancelled }] : [];
  });
}
const tidyDate = (s: string) => {
  const m = s.trim().match(/^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/);
  return m ? m[1] + (m[2] ? `T${m[2]}` : '') : '';
};

/** Stands in for the date when a cancellation email doesn't say which dates it was for. */
export const NO_DATE = '2000-01-01';

const plainRef = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const sameText = (a: string, b: string) => !!a && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Is this cancellation about this booking? */
export function cancels(c: Booking, b: Booking): boolean {
  if (c.type !== b.type) return false;
  const [cr, br] = [plainRef(c.ref), plainRef(b.ref)];
  if (cr && br && cr !== br) return false;
  const sameRef = !!cr && cr === br;
  const undated = c.start === NO_DATE;
  const when = undated || c.start.slice(0, 10) === b.start.slice(0, 10);
  if (b.type === 'stay') return sameText(c.title, b.title) ? sameRef || when : sameRef && when;
  if (!sameRef && apart(c, b)) return false;
  const route = sameText(c.from, b.from) && sameText(c.to, b.to);
  // One flight confirmation number covers several flights, so the number alone isn't enough.
  return sameRef ? route || (when && !(undated && (c.from || c.to))) : route && when && !undated;
}

/** Bookings in unopened mail that another unopened email cancels. */
export function cancelledLater(mail: MailItem[]): Set<string> {
  const ready = mail.filter((m) => m.status === 'ready');
  const found = ready.flatMap((m) => m.bookings);
  // A cancellation someone marked "Not ours" doesn't count.
  const gone = ready.filter((m) => m.filed !== 'out').flatMap((m) => m.bookings).filter((b) => b.cancelled);
  return new Set(found.filter((b) => !b.cancelled && gone.some((c) => cancels(c, b))).map((b) => b.id));
}

export type LogRow = { booking: Booking; inTrip: Booking | undefined; cancelled: boolean };

/** Every booking found in mail that's been answered, once each, in date order. */
export function mailLog(trip: Trip, mail: MailItem[]): LogRow[] {
  const gone = cancelledLater(mail);
  const rows: { booking: Booking; cancelled: boolean }[] = [];
  for (const m of mail.filter((x) => x.status === 'ready' && x.filed).sort((a, b) => a.at.localeCompare(b.at))) {
    for (const { cancelled, ...b } of m.bookings) {
      if (cancelled) continue;
      const before = findExisting({ bookings: rows.map((r) => r.booking) }, b);
      const row = before && rows.find((r) => r.booking === before);
      if (row) Object.assign(row, { booking: mergeBooking(row.booking, b), cancelled: row.cancelled || gone.has(b.id) });
      else rows.push({ booking: b, cancelled: gone.has(b.id) });
    }
  }
  return rows.map((r) => ({ ...r, inTrip: trip.bookings.find((x) => x.id === r.booking.id) ?? findExisting(trip, r.booking) }))
    .sort((a, b) => a.booking.start.localeCompare(b.booking.start));
}

/** True when an email says nothing the trip doesn't already have, so there's nothing to ask. */
export function nothingNew(trip: Trip, found: FoundBooking[]): boolean {
  return found.length > 0 && found.every((b) => {
    const old = !b.cancelled && findExisting(trip, b);
    return !!old && old.start === b.start && (!b.end || b.end === old.end) && (b.price == null || b.price === old.price) && (b.type === 'stay' || !b.details || b.details === old.details) && whose(mergeBooking(old, b)) === whose(old);
  });
}

/** The booking already in the trip that a new email is about, if any. */
export function findExisting(trip: Pick<Trip, 'bookings'>, b: Booking): Booking | undefined {
  const same = trip.bookings.filter((x) => x.type === b.type);
  return same.find((x) => b.ref && x.ref.toLowerCase() === b.ref.toLowerCase() && x.from === b.from && x.to === b.to)
    ?? same.find((x) => b.ref && x.ref.toLowerCase() === b.ref.toLowerCase() && x.start.slice(0, 10) === b.start.slice(0, 10))
    // You can both be on the same flight with tickets of your own.
    ?? same.find((x) => x.title.toLowerCase() === b.title.toLowerCase() && x.start.slice(0, 10) === b.start.slice(0, 10) && !(b.type === 'flight' && (apart(x, b) || (x.ref && b.ref && plainRef(x.ref) !== plainRef(b.ref)))));
}

/** A change email often leaves things out, so keep what we already knew. */
export function mergeBooking(old: Booking, b: Booking): Booking {
  return {
    ...old, ...b, id: old.id, by: old.by ?? b.by,
    ...(b.type === 'flight' && { for: whose(old) === whose(b) ? whose(old) : 'both' as const }),
    end: b.end ?? old.end, details: b.details || old.details, address: b.address || old.address, ref: b.ref || old.ref,
    price: b.price ?? old.price, currency: b.price == null ? old.currency : b.currency,
  };
}
