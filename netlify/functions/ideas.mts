import type { Config } from '@netlify/functions';
import { z } from 'zod';
import { STICKERS } from '../../shared/catalog';
import { body, json, refuse } from '../lib/auth';
import { ask } from '../lib/claude';

const Ask = z.object({ city: z.string().trim().min(1).max(60), month: z.string().max(20), have: z.array(z.string().max(120)).max(80) });
const Ideas = z.object({
  ideas: z.array(z.object({
    name: z.string().describe('The name someone would type into a map'),
    why: z.string().describe('Under 60 characters, concrete, no hype'),
    art: z.enum(STICKERS).describe('The sticker picture that fits best'),
  })),
});

export default async (req: Request) => {
  const no = refuse(req);
  if (no) return no;
  const q = Ask.safeParse(await body(req));
  if (!q.success) return json({ error: 'bad request' }, 400);
  try {
    const { ideas } = await ask(Ideas,
      'You suggest places to a couple with a loose, unhurried trip in Japan. Mix well-known and quieter spots: food, streets, nature, art, baths, day trips under 90 minutes. Only real places you are sure exist. Skip opening hours and prices.',
      `Suggest 6 places in and around ${q.data.city}, for ${q.data.month}. They already have: ${q.data.have.join(', ') || 'nothing yet'}.`);
    return json({ ideas: ideas.slice(0, 6) });
  } catch (e) {
    console.error('Ideas failed', e instanceof Error ? e.message : e);
    return json({ error: 'ideas' }, 502);
  }
};

export const config: Config = { path: '/api/ideas', method: 'POST', rateLimit: { windowLimit: 6, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
