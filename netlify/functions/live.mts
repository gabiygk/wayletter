import type { Config } from '@netlify/functions';
import { json, refuse } from '../lib/auth';
import { readAlerts, readFlights } from '../lib/live';
import { readTrip } from '../lib/store';

/** Gates for flights that are close, and quake news. Its own address, so a slow answer never holds up the trip. */
export default async (req: Request) => {
  const no = refuse(req);
  if (no) return no;
  const [alerts, flights] = await Promise.all([readAlerts(), readTrip().then((t) => readFlights(t.bookings))]);
  return json({ alerts, flights });
};

export const config: Config = { path: '/api/live', method: 'GET' };
