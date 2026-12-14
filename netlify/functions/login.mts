import type { Config } from '@netlify/functions';
import { body, json, same, sessionCookie } from '../lib/auth';

export default async (req: Request) => {
  const password = process.env.TRIP_PASSWORD;
  if (!password) return json({ error: 'setup', message: 'TRIP_PASSWORD is not set on Netlify yet.' }, 503);
  const given = (await body(req)) as { password?: unknown } | null;
  if (typeof given?.password !== 'string' || !same(given.password, password)) return json({ error: 'login' }, 401);
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie(password, new URL(req.url).protocol === 'https:') });
};

export const config: Config = {
  path: '/api/login', method: 'POST',
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
