import { z } from 'zod';

/** Dates are plain local strings ("2027-03-25" or "2027-03-25T10:20"): a train leaves at 10:20 Japan time wherever you are. */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const when = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/);
const id = z.string().min(1).max(60);
const text = (max: number) => z.string().trim().max(max);

/** Someone on the trip, by their account's id. */
export const Person = z.string().min(1).max(40);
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
  /** Who is on it: one person, several, or 'both', which means everyone. Left out on older bookings; ask `whose`. */
  for: z.union([Person, z.array(Person).min(1).max(20)]).optional(),
});
export type Booking = z.infer<typeof Booking>;
/** 'both' is everyone on the trip, however many that is. */
export type Whose = Person | 'both' | Person[];

/** Hotels and trains are for everyone. A flight belongs to whoever's email it came from, unless it says otherwise. */
export const whose = (b: Booking): Whose =>
  b.for ?? (b.type !== 'flight' || /\b(2|two) (adults|passengers|travell?ers|people|seats)\b/i.test(b.details) ? 'both' : b.by ?? 'both');
const listed = (b: Booking): Person[] | null => { const w = whose(b); return w === 'both' ? null : Array.isArray(w) ? w : [w]; };
export const isFor = (b: Booking, p: Person) => listed(b)?.includes(p) ?? true;
/** The people on a booking, leaving out anyone who has left the trip. */
export const ridersOf = (b: Booking, people: Trip['people']): Person[] => listed(b)?.filter((p) => p in people) ?? Object.keys(people);
/** Names to put on a booking, or nothing when it's for everyone. */
export const ridersText = (b: Booking, people: Trip['people']): string => {
  const on = ridersOf(b, people);
  return on.length === Object.keys(people).length ? '' : on.map((p) => people[p]).join(' and ');
};
/** Nobody is on both of them. */
const apart = (a: Booking, b: Booking) => { const [x, y] = [listed(a), listed(b)]; return !!x && !!y && !x.some((p) => y.includes(p)); };
const together = (a: Booking, b: Booking): Whose => {
  const [x, y] = [listed(a), listed(b)];
  if (!x || !y) return 'both';
  const all = [...new Set([...x, ...y])].sort();
  return all.length === 1 ? all[0] : all;
};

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

/** One line on a sticky note: something to buy, eat or remember. Lines without a `page` are on the city's first note, whose id is the city's own. */
export const Note = z.object({ id, stop: id, page: id.optional(), text: text(300).min(1), done: z.boolean() });
export type Note = z.infer<typeof Note>;
export const pageOf = (n: Note) => n.page ?? n.stop;

/** A sticky note on a city. Each city can have several, like a wish list each. */
export const Page = z.object({
  id, stop: id, title: text(60),
  /** A list to tick off, unless it says it's for writing on. */
  kind: z.enum(['list', 'text']).optional(),
  body: text(10000).optional(),
});
export type Page = z.infer<typeof Page>;

/** How a trip looks. The colors and pictures are in src/looks.ts. */
export const LOOKS = ['blossom', 'neon', 'snow', 'wave', 'maple', 'ramen'] as const;
export const LookId = z.enum(LOOKS);
export type LookId = z.infer<typeof LookId>;

export const Trip = z.object({
  title: text(60),
  /** Names by id. The server fills this in from who has joined. */
  people: z.record(Person, text(30)),
  look: LookId.optional(),
  ready: z.boolean(),
  stops: z.array(Stop).max(40),
  bookings: z.array(Booking).max(200),
  places: z.array(Place).max(500),
  /** Left out on trips saved before notes existed. */
  notes: z.array(Note).optional(),
  pages: z.array(Page).optional(),
});
export type Trip = z.infer<typeof Trip>;

export const emptyTrip = (): Trip => ({ title: 'Japan', people: {}, ready: false, stops: [], bookings: [], places: [] });

/** Edits are sent as small steps, so two people editing at once don't wipe out each other's changes. */
export const Op = z.discriminatedUnion('op', [
  z.object({ op: z.literal('trip'), title: text(60).min(1) }),
  z.object({ op: z.literal('look'), look: LookId }),
  z.object({ op: z.literal('stop'), item: Stop }),
  z.object({ op: z.literal('booking'), item: Booking }),
  z.object({ op: z.literal('place'), item: Place }),
  z.object({ op: z.literal('note'), item: Note }),
  z.object({ op: z.literal('page'), item: Page }),
  z.object({ op: z.literal('write'), id, body: text(10000) }),
  z.object({ op: z.literal('spot'), id, at: Spot }),
  z.object({ op: z.literal('remove'), list: z.enum(['stops', 'bookings', 'places', 'notes', 'pages']), id }),
]);
export type Op = z.infer<typeof Op>;
export const Ops = z.array(Op).min(1).max(60);

export type Sheet = Page & { lines: Note[] };
/** A city's sticky notes. Lines with no note of their own still show, so nothing anyone wrote can go missing. */
export function sheetsOf(trip: Trip, stop: Stop): Sheet[] {
  const lines = (trip.notes ?? []).filter((n) => n.stop === stop.id);
  const pages = (trip.pages ?? []).filter((p) => p.stop === stop.id);
  const loose = [...new Set(lines.map(pageOf))].filter((x) => !pages.some((p) => p.id === x)).map((x) => ({ id: x, stop: stop.id, title: `Notes for ${stop.city}`.slice(0, 60) }));
  const first = (p: Page) => (p.id === stop.id ? 0 : 1);
  return [...loose, ...pages].sort((a, b) => first(a) - first(b)).map((p) => ({ ...p, lines: lines.filter((n) => pageOf(n) === p.id) }));
}

const put = <T extends { id: string }>(list: T[], item: T) =>
  list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];

export function applyOps(trip: Trip, ops: Op[]): Trip {
  return ops.reduce((t, o): Trip => {
    switch (o.op) {
      case 'trip': return { ...t, title: o.title, ready: true };
      case 'look': return { ...t, look: o.look };
      case 'stop': return { ...t, stops: put(t.stops, o.item).sort((a, b) => a.start.localeCompare(b.start)) };
      case 'booking': return { ...t, bookings: put(t.bookings, o.item) };
      case 'spot': return { ...t, bookings: t.bookings.map((b) => (b.id === o.id ? { ...b, at: o.at } : b)) };
      case 'place': return { ...t, places: put(t.places, o.item) };
      case 'note': return { ...t, notes: put(t.notes ?? [], o.item) };
      // Renaming a note sends only its name, so it can't undo what someone else is writing on it.
      case 'page': return { ...t, pages: put(t.pages ?? [], { ...t.pages?.find((p) => p.id === o.item.id), ...o.item }) };
      case 'write': return { ...t, pages: (t.pages ?? []).map((p) => (p.id === o.id ? { ...p, body: o.body } : p)) };
      case 'remove': return {
        ...t, [o.list]: ((t[o.list] ?? []) as { id: string }[]).filter((x) => x.id !== o.id),
        // A city's notes go with it.
        ...(o.list === 'stops' && t.notes && { notes: t.notes.filter((n) => n.stop !== o.id) }),
        ...(o.list === 'stops' && t.pages && { pages: t.pages.filter((p) => p.stop !== o.id) }),
        // And a note's lines go with the note.
        ...(o.list === 'pages' && t.notes && { notes: t.notes.filter((n) => pageOf(n) !== o.id) }),
      };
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
    return !!old && old.start === b.start && (!b.end || b.end === old.end) && (b.price == null || b.price === old.price) && (b.type === 'stay' || !b.details || b.details === old.details) && String(together(old, b)) === String(whose(old));
  });
}

/** Two hops on one ticket, like Newark to Chicago and Chicago to Tokyo. They share a confirmation number and often a day, but they leave from different places. */
const otherHop = (a: Booking, b: Booking) => a.type !== 'stay' && !!a.from && !!b.from && !sameText(a.from, b.from) && !(/\d/.test(a.title) && sameText(a.title, b.title));

/** The booking already in the trip that a new email is about, if any. */
export function findExisting(trip: Pick<Trip, 'bookings'>, b: Booking): Booking | undefined {
  const same = trip.bookings.filter((x) => x.type === b.type && !otherHop(x, b));
  return same.find((x) => b.ref && x.ref.toLowerCase() === b.ref.toLowerCase() && x.from === b.from && x.to === b.to)
    ?? same.find((x) => b.ref && x.ref.toLowerCase() === b.ref.toLowerCase() && x.start.slice(0, 10) === b.start.slice(0, 10))
    // You can both be on the same flight with tickets of your own.
    ?? same.find((x) => x.title.toLowerCase() === b.title.toLowerCase() && x.start.slice(0, 10) === b.start.slice(0, 10) && !(b.type === 'flight' && (apart(x, b) || (x.ref && b.ref && plainRef(x.ref) !== plainRef(b.ref)))));
}

/** A change email often leaves things out, so keep what we already knew. */
export function mergeBooking(old: Booking, b: Booking): Booking {
  return {
    ...old, ...b, id: old.id, by: old.by ?? b.by,
    ...(b.type === 'flight' && { for: together(old, b) }),
    end: b.end ?? old.end, details: b.details || old.details, address: b.address || old.address, ref: b.ref || old.ref,
    price: b.price ?? old.price, currency: b.price == null ? old.currency : b.currency,
  };
}
