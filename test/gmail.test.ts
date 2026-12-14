import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, expect, it } from 'vitest';
import { readIncoming } from '../netlify/lib/email';

const source = readFileSync('gmail/trip-mail.gs', 'utf8');
const ago = (days: number) => new Date(Date.now() - days * 864e5);
const mail = (id: string, from: string, subject: string, days: number, more: object = {}) => {
  const m = { body: '<style>x</style><p>Tokyo</p>', plain: 'Tokyo', draft: false, trash: false, files: [] as object[], ...more };
  return { getId: () => id, getFrom: () => from, getSubject: () => subject, getDate: () => ago(days), getBody: () => m.body, getPlainBody: () => m.plain, isDraft: () => m.draft, isInTrash: () => m.trash, getAttachments: () => m.files };
};
type Sent = { to: string; subject: string; text: string; options: { htmlBody?: string; attachments?: unknown[] } };
let out: Sent[], props: Record<string, string>, logs: string[], triggers: string[], queries: string[];
beforeEach(() => { out = []; props = {}; logs = []; triggers = []; queries = []; });

function run(fn: string, inbox: ReturnType<typeof mail>[], address = 'abc123+b@cloudmailin.net', failAt = -1) {
  const trigger = (name: string) => ({ timeBased: () => ({ everyHours: () => ({ create: () => triggers.push(name) }) }) });
  runInNewContext(`${source.replace(/(MY_TRIP_ADDRESS = ')[^']*/, `$1${address}`)}\n${fn}()`, {
    console: { log: (s: string) => logs.push(s) },
    GmailApp: {
      search: (q: string, at: number) => { queries.push(q); return at ? [] : inbox.map((m) => ({ getMessages: () => [m] })); },
      sendEmail: (to: string, subject: string, text: string, options: Sent['options']) => { if (out.length === failAt) throw new Error('quota'); out.push({ to, subject, text, options }); },
    },
    PropertiesService: { getUserProperties: () => ({ getProperties: () => ({ ...props }), setProperty: (k: string, v: string) => { props[k] = v; }, deleteProperty: (k: string) => { delete props[k]; } }) },
    ScriptApp: { newTrigger: trigger, getProjectTriggers: () => [...triggers], deleteTrigger: (t: string) => { triggers.splice(triggers.indexOf(t), 1); } },
    LockService: { getUserLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Utilities: { formatDate: (d: Date) => d.toISOString().slice(0, 10) }, Session: { getScriptTimeZone: () => 'UTC' },
  });
}

const inbox = () => [
  mail('new', 'Booking.com <noreply@booking.com>', 'Your booking is confirmed', 2),
  mail('old', 'United Airlines <Receipts@united.com>', 'eTicket Itinerary and Receipt for Confirmation ABC123', 90),
  mail('fake', 'United <x@united.com.evil.example>', 'Booking confirmed', 2),
  mail('fake2', 'x@notunited.com', 'Booking confirmed', 2),
  mail('ad', 'United <offers@news.united.com>', 'Fly to Tokyo from $599', 2),
  mail('friend', 'Pal <pal@gmail.com>', 'Re: booking', 2),
  mail('ancient', 'x@united.com', 'Booking confirmed', 500),
  mail('draft', 'x@united.com', 'Booking confirmed', 2, { draft: true }),
  mail('trash', 'x@united.com', 'Booking confirmed', 2, { trash: true }),
];

it('previews only real bookings, and sends nothing', () => {
  run('preview', inbox());
  expect(logs.length).toBe(3);
  expect(out).toEqual([]);
  expect(props).toEqual({});
});
it('sends oldest first, once, and checks hourly with one timer', () => {
  run('start', inbox());
  run('start', inbox());
  expect(out.map((m) => m.subject)).toEqual(['eTicket Itinerary and Receipt for Confirmation ABC123', 'Your booking is confirmed']);
  expect(out.every((m) => m.to === 'abc123+b@cloudmailin.net')).toBe(true);
  expect(triggers).toEqual(['sendNew']);
  run('stop', []);
  expect(triggers).toEqual([]);
});
it('picks up where it left off after a failure', () => {
  expect(() => run('sendNew', inbox(), undefined, 1)).toThrow('quota');
  run('sendNew', inbox());
  expect(out.length).toBe(2);
});
it('won’t start without a real trip address', () => {
  for (const a of ['PASTE', 'abc123@cloudmailin.net', 'me+a@gmail.com']) expect(() => run('start', inbox(), a)).toThrow('Mail page');
  expect(out).toEqual([]);
  expect(triggers).toEqual([]);
});
it('keeps each email under the size limit', () => {
  const pdf = (n: number) => ({ getContentType: () => 'application/pdf', getSize: () => n, copyBlob: () => n });
  run('sendNew', [mail('big', 'x@united.com', 'Receipt', 1, { body: 'x'.repeat(900000), plain: 'y'.repeat(900000), files: [pdf(800000), pdf(90000)] })]);
  expect(out[0].options.htmlBody).toBeUndefined();
  expect(out[0].text.length).toBeLessThan(51000);
  expect(out[0].options.attachments).toEqual([90000]);
});
it('is understood by the app, with the right person', () => {
  run('sendNew', inbox());
  const r = readIncoming({ envelope: { to: out[0].to }, headers: { subject: out[0].subject, from: 'me@gmail.com' }, plain: out[0].text, html: out[0].options.htmlBody });
  expect(r.who).toBe('b');
  expect(r.raw.body).toContain('Originally sent');
  expect(r.raw.body).toContain('Receipts@united.com');
});
it('can send everything again', () => {
  run('sendNew', inbox());
  run('sendAgain', inbox());
  expect(out.length).toBe(4);
  run('sendNew', inbox());
  expect(out.length).toBe(4);
});
