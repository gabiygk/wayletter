import { getStore } from '@netlify/blobs';
import type { Shelf } from './cloud';

/** Netlify's storage. Another one only needs these three. */
export const shelf = (): Shelf => {
  const store = getStore({ name: 'wayletter', consistency: 'strong' });
  return {
    get: async <T>(key: string) => { const r = await store.getWithMetadata(key, { type: 'json' }); return r?.etag ? { data: r.data as T, tag: r.etag } : null; },
    put: async (key, data, tag) => (await store.setJSON(key, data, tag ? { onlyIfMatch: tag } : { onlyIfNew: true })).modified,
    del: (key) => store.delete(key),
  };
};
