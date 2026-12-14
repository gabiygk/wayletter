import { createHash } from 'node:crypto';
import type { Config, Context } from '@netlify/functions';
import type { MailItem } from '../../shared/model';
import { body, json, same } from '../lib/auth';
import { readIncoming, readMail } from '../lib/email';
import { dropMail, getRaw, listMail, putMail, putRaw } from '../lib/store';

/** CloudMailin posts every email sent to the trip address here, with the secret as the password. */
export default async (req: Request, context: Context) => {
  const secret = process.env.INBOUND_SECRET;
  if (!secret) return json({ error: 'INBOUND_SECRET is not set' }, 503);
  const basic = Buffer.from(req.headers.get('authorization')?.replace(/^Basic /i, '') ?? '', 'base64').toString();
  if (!same(basic.slice(basic.indexOf(':') + 1), secret)) return json({ error: 'no' }, 401);

  const payload = await body(req);
  if (!payload || typeof payload !== 'object') return json({ error: 'bad request' }, 400);
  const { who, raw, confirm } = readIncoming(payload);
  // A flood of junk shouldn't run up the bill. A 4xx tells CloudMailin not to retry.
  const all = await listMail();
  if (all.length >= 400 || all.filter((m) => !m.filed).length >= 60) return json({ error: 'mailbox full' }, 422);

  // The same email sent twice shouldn't be read, or paid for, twice.
  const print = createHash('sha256').update(JSON.stringify([who, raw.subject, raw.body])).digest('hex').slice(0, 32);
  for (const m of all.filter((x) => x.status !== 'gmail' && x.who === who && x.subject === raw.subject)) {
    if (m.print ? m.print !== print : (await getRaw(m.id))?.body !== raw.body) continue;
    if (m.status === 'ready' || (m.status === 'reading' && Date.now() - Date.parse(m.at) < 120_000)) return json({ ok: true, again: true });
    await dropMail(m.id); // It got stuck last time, so start over.
  }

  const at = new Date().toISOString();
  const item: MailItem = {
    id: `${at.replace(/\D/g, '').slice(0, 14)}-${crypto.randomUUID().slice(0, 8)}`,
    at, who, from: raw.from, subject: raw.subject, status: confirm ? 'gmail' : 'reading', bookings: [], confirm, print,
  };
  if (!confirm) await putRaw(item.id, raw);
  await putMail(item);
  if (!confirm) context.waitUntil(readMail(item));
  return json({ ok: true });
};

export const config: Config = { path: '/api/inbound', method: 'POST' };
