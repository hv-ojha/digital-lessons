import { createHash } from 'crypto';
import { getRedis } from '../redis';
import { log } from '../observability/logger';
import type { GenerationConfig, GenerationResponse } from './models/base';

const TTL_SECONDS = 7 * 24 * 60 * 60;

const keyFor = (prompt: string, config: GenerationConfig & { model?: string }) =>
  `llm:cache:${createHash('sha256').update(prompt).update(JSON.stringify(config)).digest('hex')}`;

/** Stores AI answers for a week. A cache problem is logged and treated as a miss, never an error. */
export const aiCache = {
  async get(prompt: string, config: GenerationConfig & { model?: string }): Promise<GenerationResponse | null> {
    try {
      return (await getRedis()?.get<GenerationResponse>(keyFor(prompt, config))) ?? null;
    } catch (error) {
      log('warn', 'ai_cache_get_failed', { error });
      return null;
    }
  },

  async set(prompt: string, config: GenerationConfig & { model?: string }, response: GenerationResponse) {
    try {
      await getRedis()?.set(keyFor(prompt, config), response, { ex: TTL_SECONDS });
    } catch (error) {
      log('warn', 'ai_cache_set_failed', { error });
    }
  },
};
