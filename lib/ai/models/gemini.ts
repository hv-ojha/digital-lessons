import { ApiError, GoogleGenAI, HarmBlockThreshold, HarmCategory, ThinkingLevel } from '@google/genai';
import { log } from '../../observability/logger';
import { AIModelProvider, GenerationRequest, GenerationResponse } from './base';

/** Answers when the newest model is overloaded, which on the free tier is often. */
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const TIMEOUT_MS = 60_000;
const LONGEST_WAIT_S = 30;

/** Stricter than Google's default for an audience of children, yet loose enough for history, health and biology. */
const SAFETY = [HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, HarmCategory.HARM_CATEGORY_HARASSMENT, HarmCategory.HARM_CATEGORY_HATE_SPEECH]
  .map((category) => ({ category, threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE }));
const BLOCKED = ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST'];

/** Overloaded, out of quota, or no answer in time. Another model may still work; for any other error it would not help. */
const isBusy = (error: unknown) => (error instanceof ApiError ? error.status === 429 || error.status >= 500 : error instanceof Error);

export class GeminiModelProvider extends AIModelProvider {
  private readonly client = new GoogleGenAI({ apiKey: this.apiKey, httpOptions: { timeout: TIMEOUT_MS } });

  async generateText(request: GenerationRequest): Promise<GenerationResponse> {
    try {
      return await this.ask(this.modelName, request);
    } catch (error) {
      if (this.modelName === FALLBACK_MODEL || !isBusy(error)) throw error;
      log('warn', 'ai_model_busy', { model: this.modelName, fallback: FALLBACK_MODEL, error: error instanceof Error ? error.message : error });
      return this.askPatiently(FALLBACK_MODEL, request);
    }
  }

  /** The free tier also limits requests per minute, and says how long to wait. A whole class posting at once should not fail for that. */
  private async askPatiently(model: string, request: GenerationRequest): Promise<GenerationResponse> {
    try {
      return await this.ask(model, request);
    } catch (error) {
      const wait = error instanceof ApiError && error.status === 429 ? Number(error.message.match(/"retryDelay":\s*"(\d+)/)?.[1]) : NaN;
      if (!(wait <= LONGEST_WAIT_S)) throw error;
      await new Promise((resolve) => setTimeout(resolve, (wait + 1) * 1000));
      return this.ask(model, request);
    }
  }

  private async ask(model: string, { prompt, systemPrompt }: GenerationRequest): Promise<GenerationResponse> {
    const response = await this.client.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction: systemPrompt,
        maxOutputTokens: 65536,
        safetySettings: SAFETY,
        // Thinking uses up output tokens and time. The small model needs some to write good questions; the big one needs little.
        thinkingConfig: { thinkingLevel: model === FALLBACK_MODEL ? ThinkingLevel.MEDIUM : ThinkingLevel.LOW },
      },
    });
    const usage = response.usageMetadata;
    const refusal = response.promptFeedback?.blockReason ?? response.candidates?.[0]?.finishReason;

    return {
      text: response.text?.trim() ?? '',
      model,
      tokensUsed: {
        input: usage?.promptTokenCount ?? 0,
        // Thinking tokens are billed as output but reported separately.
        output: (usage?.candidatesTokenCount ?? 0) + (usage?.thoughtsTokenCount ?? 0),
        cached: usage?.cachedContentTokenCount ?? 0,
      },
      truncated: response.candidates?.[0]?.finishReason === 'MAX_TOKENS',
      ...(refusal && BLOCKED.includes(refusal) && { blocked: true }),
    };
  }
}
