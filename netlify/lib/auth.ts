import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'trip';
const YEAR = 60 * 60 * 24 * 365;

export const same = (a: string, b: string) =>
  timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

/** Tied to the password, so changing the password signs everyone out. */
const token = (password: string) => createHmac('sha256', password).update('trip-session-v1').digest('hex');

export const sessionCookie = (password: string, secure: boolean) =>
  `${COOKIE}=${token(password)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${YEAR}${secure ? '; Secure' : ''}`;

export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

/** Returns a refusal to send back, or null when the visitor is signed in. */
export function refuse(req: Request): Response | null {
  const password = process.env.TRIP_PASSWORD;
  if (!password) return json({ error: 'setup', message: 'TRIP_PASSWORD is not set on Netlify yet.' }, 503);
  const cookie = req.headers.get('cookie')?.split(/;\s*/).find((c) => c.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1) ?? '';
  if (!same(cookie, token(password))) return json({ error: 'login' }, 401);
  // Only our own page may make changes.
  if (req.method !== 'GET' && !req.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'bad request' }, 415);
  return null;
}

export const body = async (req: Request): Promise<unknown> => req.json().catch(() => null);
