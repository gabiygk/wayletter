import type { Config } from '@netlify/functions';
import { Ops } from '../../shared/model';
import { body, json, refuse } from '../lib/auth';
import { editTrip, listMail, readTrip } from '../lib/store';

export default async (req: Request) => {
  const no = refuse(req);
  if (no) return no;
  if (req.method === 'GET') {
    const [trip, mail] = await Promise.all([readTrip(), listMail()]);
    return json({ trip, mail, address: process.env.TRIP_EMAIL ?? '' });
  }
  const ops = Ops.safeParse(await body(req));
  if (!ops.success) return json({ error: 'bad request', message: ops.error.issues[0]?.message }, 400);
  return json({ trip: await editTrip(ops.data) });
};

export const config: Config = { path: '/api/trip', method: ['GET', 'POST'] };
