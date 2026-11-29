import { traceable } from 'langsmith/traceable';
import { aiCache } from './semantic-cache';
import { calculateCost, recordCost } from './cost-tracker';
import { checkInput, SECURITY_INSTRUCTIONS } from './prompt-security';
import { getModelProvider } from './models/factory';
import type { GenerationConfig, GenerationResponse } from './models/base';
import { log } from '../observability/logger';
import { tracer } from './tracing';

/** The provider could not answer. Unlike a bad answer, trying again later may work. */
export class AICallError extends Error {}

interface AICall {
  operation: string;
  /** User text in here must already be wrapped with wrapUserInput. */
  prompt: string;
  systemPrompt: string;
  /** The raw user text, for the security check. */
  userInput: string;
  config: GenerationConfig;
  correlationId: string;
  lessonId?: string;
  useCache: boolean;
  /** Answers that fail this are returned but not cached. */
  isCacheable?: (text: string) => boolean;
}

/** What was sent to the AI and what came back, exactly. */
const ask = traceable(
  (request: { model: string; systemPrompt: string; prompt: string }, config: GenerationConfig) =>
    getModelProvider().generateText({ prompt: request.prompt, systemPrompt: request.systemPrompt, config }),
  { name: 'ask_ai', run_type: 'llm', client: tracer },
);

/** Every AI call goes through here: security rules, cache, cost and logging in one place. */
export async function callAI(call: AICall): Promise<GenerationResponse> {
  const { operation, prompt, correlationId, lessonId } = call;
  const started = Date.now();
  const systemPrompt = call.systemPrompt + SECURITY_INSTRUCTIONS;
  const security = checkInput(call.userInput);
  const context = { operation, correlationId, lessonId };

  if (!security.isSafe) log('warn', 'ai_suspicious_input', { ...context, risk: security.riskLevel, threats: security.threats });

  let response: GenerationResponse;
  let cacheKey: GenerationConfig & { model: string };
  try {
    const provider = getModelProvider();
    cacheKey = { ...call.config, model: provider.getModelName() };

    const hit = call.useCache ? await aiCache.get(prompt + systemPrompt, cacheKey) : null;
    if (hit) {
      log('info', 'ai_cache_hit', context);
      return hit;
    }
    response = await ask({ model: cacheKey.model, systemPrompt, prompt }, call.config);
  } catch (error) {
    log('error', 'ai_call_failed', { ...context, error, duration: Date.now() - started });
    throw new AICallError('AI provider call failed', { cause: error });
  }

  const { input, output, cached } = response.tokensUsed;
  const cost = calculateCost(response.model, input, output, cached);
  await recordCost({
    correlation_id: correlationId,
    lesson_id: lessonId,
    model: response.model,
    input_tokens: input,
    output_tokens: output,
    cached_tokens: cached,
    cost,
    metadata: { operation, suspicious: !security.isSafe },
  });
  log('info', 'ai_call_completed', { ...context, model: response.model, input, output, cached, cost, duration: Date.now() - started });

  // The fallback model's answers are not kept: they would outlive the rush that made them necessary.
  if (call.useCache && response.model === cacheKey.model && response.text && !response.truncated && (call.isCacheable?.(response.text) ?? true)) {
    await aiCache.set(prompt + systemPrompt, cacheKey, response);
  }
  return response;
}
