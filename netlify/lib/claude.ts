import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import type { z } from 'zod';

/** On Netlify the key and address are filled in automatically (AI Gateway). */
export async function ask<T extends z.ZodType>(schema: T, system: string, content: Anthropic.MessageParam['content']): Promise<z.infer<T>> {
  const client = new Anthropic({ timeout: 50_000, maxRetries: 0 });
  const res = await client.messages.parse({
    model: 'claude-opus-5-5',
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    system,
    messages: [{ role: 'user', content }],
    output_config: { effort: 'low', format: zodOutputFormat(schema) },
  });
  if (res.stop_reason !== 'end_turn' || !res.parsed_output) throw new Error(`No usable answer (${res.stop_reason})`);
  return res.parsed_output as z.infer<T>;
}
