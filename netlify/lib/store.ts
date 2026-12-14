import { getStore } from '@netlify/blobs';
import { applyOps, emptyTrip, type MailItem, type Op, type Trip } from '../../shared/model';

const trips = () => getStore({ name: 'trip', consistency: 'strong' });
const mail = () => getStore({ name: 'mail', consistency: 'strong' });
const raw = () => getStore({ name: 'mail-raw', consistency: 'strong' });

export async function readTrip(): Promise<Trip> {
  return ((await trips().get('trip', { type: 'json' })) as Trip | null) ?? emptyTrip();
}

/** Re-applies the edit on top of the newest copy if the other person saved in between. */
export async function editTrip(ops: Op[]): Promise<Trip> {
  const store = trips();
  for (let i = 0; i < 8; i++) {
    const cur = await store.getWithMetadata('trip', { type: 'json' });
    const next = applyOps((cur?.data as Trip) ?? emptyTrip(), ops);
    const { modified } = await store.setJSON('trip', next, cur?.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true });
    if (modified) return next;
    await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
  }
  throw new Error('Too many people saving at once');
}

export type RawMail = { subject: string; from: string; body: string; pdfs: string[] };

export async function listMail(): Promise<MailItem[]> {
  const store = mail();
  const { blobs } = await store.list();
  const items = await Promise.all(blobs.map((b) => store.get(b.key, { type: 'json' }) as Promise<MailItem | null>));
  return items.filter((m): m is MailItem => !!m).sort((a, b) => b.at.localeCompare(a.at));
}
export const getMail = (id: string) => mail().get(id, { type: 'json' }) as Promise<MailItem | null>;
export const putMail = (m: MailItem) => mail().setJSON(m.id, m);
export const getRaw = (id: string) => raw().get(id, { type: 'json' }) as Promise<RawMail | null>;
export const putRaw = (id: string, r: RawMail) => raw().setJSON(id, r);
/** Moves an answered email to the log. Its text isn't needed any more, so that goes. */
export async function fileMail(m: MailItem, filed: 'in' | 'out') {
  await putMail({ ...m, filed });
  await raw().delete(m.id);
}
export async function dropMail(id: string) {
  await Promise.all([mail().delete(id), raw().delete(id)]);
}
