import type { Config } from '@netlify/functions';
import { z } from 'zod';
import { body, json, refuse } from '../lib/auth';
import { readMail } from '../lib/email';
import { dropMail, fileMail, getMail } from '../lib/store';

const Ask = z.object({ id: z.string().regex(/^[\w-]{1,60}$/), action: z.enum(['drop', 'retry', 'in', 'out']) });

export default async (req: Request) => {
  const no = refuse(req);
  if (no) return no;
  const ask = Ask.safeParse(await body(req));
  if (!ask.success) return json({ error: 'bad request' }, 400);
  if (ask.data.action === 'drop') { await dropMail(ask.data.id); return json({ ok: true }); }
  const item = await getMail(ask.data.id);
  if (!item) return json({ error: 'gone' }, 404);
  if (ask.data.action !== 'retry') {
    if (item.status !== 'ready') return json({ error: 'bad request' }, 400);
    await fileMail(item, ask.data.action);
    return json({ ok: true });
  }
  return json({ item: await readMail(item) });
};

export const config: Config = { path: '/api/mail', method: 'POST' };
