import { afterEach, describe, expect, it, vi } from 'vitest';
import { createModelProvider } from '@/lib/ai/models/factory';
import { GeminiModelProvider } from '@/lib/ai/models/gemini';
import { OpenAIModelProvider } from '@/lib/ai/models/openai';

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

describe('AI model factory', () => {
  it.each([['gemini', 'gemini-4-hydrogen', GeminiModelProvider], ['openai', 'gpt-4o', OpenAIModelProvider]] as const)('creates %s', (provider, modelName, type) => {
    const made = createModelProvider({ provider, modelName, apiKey: 'test-key' });
    expect(made).toBeInstanceOf(type);
    expect(made.getModelName()).toBe(modelName);
  });

  it('rejects an unknown provider and a missing key', () => {
    expect(() => createModelProvider({ provider: 'nope' as never, modelName: 'm', apiKey: 'k' })).toThrow('Unknown AI provider');
    expect(() => createModelProvider({ provider: 'gemini', modelName: 'm', apiKey: '' })).toThrow('API key is required');
  });

  it('needs no key until it is used, then reuses one instance', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    const { getModelProvider } = await import('@/lib/ai/models/factory');
    expect(() => getModelProvider()).toThrow('API key is required');
    vi.stubEnv('GEMINI_API_KEY', 'k');
    expect(getModelProvider()).toBe(getModelProvider());
  });

  it('asks Gemini with room for a whole lesson and reads the answer back', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: 'thought', thought: true }, { text: ' {"a":1} ' }] }, finishReason: 'MAX_TOKENS' }],
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5, thoughtsTokenCount: 7, cachedContentTokenCount: 2 },
    }), { headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const answer = await new GeminiModelProvider('k', 'gemini-4-hydrogen').generateText({ prompt: 'p', systemPrompt: 's', config: { temperature: 0.3 } });
    vi.unstubAllGlobals();

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain('/gemini-4-hydrogen:generateContent');
    expect(JSON.parse(String(init!.body))).toMatchObject({
      systemInstruction: { parts: [{ text: 's' }] },
      generationConfig: { maxOutputTokens: 65536, thinkingConfig: { thinkingLevel: 'LOW' } },
    });
    expect(String(init!.body)).not.toContain('temperature');
    expect(answer).toEqual({ text: '{"a":1}', model: 'gemini-4-hydrogen', tokensUsed: { input: 10, output: 12, cached: 2 }, truncated: true });
  });

  const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const good = { candidates: [{ content: { parts: [{ text: 'ok' }] }, finishReason: 'STOP' }] };
  const askGemini = (modelName = 'gemini-4-hydrogen') => new GeminiModelProvider('k', modelName).generateText({ prompt: 'p', systemPrompt: 's', config: {} });

  it.each([
    [{ promptFeedback: { blockReason: 'PROHIBITED_CONTENT' } }, true],
    [{ candidates: [{ content: { parts: [] }, finishReason: 'SAFETY' }] }, true],
    [{ candidates: [{ content: { parts: [{ text: 'a' }] }, finishReason: 'MAX_TOKENS' }] }, undefined],
    [{ candidates: [{ content: { parts: [] }, finishReason: 'RECITATION' }] }, undefined],
    [good, undefined],
  ])('knows a blocked answer from another: %j', async (body, blocked) => {
    const fetchMock = vi.fn<typeof fetch>(async () => reply(200, body));
    vi.stubGlobal('fetch', fetchMock);
    expect((await askGemini()).blocked).toBe(blocked);
    const { safetySettings } = JSON.parse(String(fetchMock.mock.calls[0][1]!.body));
    expect(safetySettings).toHaveLength(4);
    expect(safetySettings[0].threshold).toBe('BLOCK_MEDIUM_AND_ABOVE');
    vi.unstubAllGlobals();
  });

  it.each([503, 429])('falls back to the lite model when the newest one answers %i', async (status) => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (url) => (String(url).includes('lite') ? reply(200, good) : reply(status, { error: { code: status, message: 'busy' } }))));
    expect(await askGemini()).toMatchObject({ text: 'ok', model: 'gemini-3.5-flash-lite' });
    vi.unstubAllGlobals();
  }, 20_000);

  it('waits out a short per-minute limit, but not a daily one', async () => {
    vi.useFakeTimers();
    const limited = (delay: string) => reply(429, { error: { code: 429, message: 'quota', details: [{ retryDelay: delay }] } });
    const answers = [limited('39050s'), limited('4s'), reply(200, good)];
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async () => answers.shift()!));
    const waiting = askGemini();
    await vi.advanceTimersByTimeAsync(5000);
    expect((await waiting).model).toBe('gemini-3.5-flash-lite');

    const fetchMock = vi.fn<typeof fetch>(async () => limited('39050s'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askGemini()).rejects.toThrow('quota');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('falls back when the network gives up', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>(async (url) => {
      if (String(url).includes('lite')) return reply(200, good);
      throw new DOMException('aborted', 'AbortError');
    }));
    expect((await askGemini()).model).toBe('gemini-3.5-flash-lite');
    vi.unstubAllGlobals();
  }, 20_000);

  it('does not hide a bad key behind the fallback', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => reply(400, { error: { code: 400, message: 'API key not valid' } }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(askGemini()).rejects.toThrow('API key not valid');
    expect(fetchMock.mock.calls.every(([url]) => String(url).includes('hydrogen'))).toBe(true);
    vi.unstubAllGlobals();
  }, 20_000);
});
