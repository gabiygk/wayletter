import { expect, it, vi } from 'vitest';

// Storage that checks and writes in one step, like Netlify's does.
vi.mock('@netlify/blobs', () => {
  let cur: { data: unknown; etag: string } | null = null, n = 0;
  const wait = () => new Promise((r) => setTimeout(r, Math.random() * 10));
  return { getStore: () => ({
    get: async () => cur && structuredClone(cur.data),
    getWithMetadata: async () => { await wait(); const c = cur && structuredClone(cur); await wait(); return c; },
    setJSON: async (_: string, data: unknown, o: { onlyIfMatch?: string; onlyIfNew?: boolean }) => {
      await wait();
      if (o.onlyIfNew ? cur : cur?.etag !== o.onlyIfMatch) return { modified: false };
      cur = { data: structuredClone(data), etag: String(++n) };
      return { modified: true };
    },
  }) };
});

it('keeps every change when several people save at the same moment', async () => {
  const { editTrip, readTrip } = await import('../netlify/lib/store');
  const item = (id: string) => ({ id, name: id, why: '', city: 'Tokyo', art: 'star', day: null, lat: null, lng: null, by: null });
  await Promise.all(['a', 'b', 'c', 'd'].map((id) => editTrip([{ op: 'place', item: item(id) }])));
  expect((await readTrip()).places.map((p) => p.id).sort()).toEqual(['a', 'b', 'c', 'd']);
});
