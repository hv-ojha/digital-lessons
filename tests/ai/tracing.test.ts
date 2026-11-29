import { afterEach, expect, it, vi } from 'vitest';

vi.mock('@/lib/ai/semantic-cache', () => ({ aiCache: { get: async () => null, set: async () => {} } }));
vi.mock('@/lib/ai/cost-tracker', () => ({ calculateCost: () => 0, recordCost: async () => {} }));
const generateText = vi.hoisted(() => vi.fn());
vi.mock('@/lib/ai/models/factory', () => ({ getModelProvider: () => ({ getModelName: () => 'm', generateText }) }));
const h = vi.hoisted(() => ({ runs: new Map<string, Record<string, unknown>>(), flush: vi.fn() }));
vi.mock('langsmith', async (original) => ({
  ...(await original<object>()),
  Client: class {
    createRun = async (run: { id: string }) => { h.runs.set(run.id, { ...run }); };
    updateRun = async (id: string, change: object) => { h.runs.set(id, { ...h.runs.get(id), ...change }); };
    awaitPendingTraceBatches = h.flush;
  },
}));

afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.useRealTimers(); });

it('shows every prompt, answer and reason for sending one back, and sends it all before finishing', async () => {
  vi.stubEnv('LANGCHAIN_TRACING_V2', 'true');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const valid = JSON.stringify({ type: 'quiz', title: 'T', questions: [{ question: 'Q', options: ['a', 'b'], correctIndex: 0, explanation: 'E' }] });
  const says = (text: string) => ({ text, model: 'm', tokensUsed: { input: 1, output: 1, cached: 0 }, truncated: false });
  generateText.mockResolvedValueOnce(says('oops')).mockResolvedValueOnce(says(valid));

  const { generateLessonJson } = await import('@/lib/ai/generator-json');
  expect((await generateLessonJson('planets')).success).toBe(true);

  const runs = [...h.runs.values()];
  const root = runs.find((r) => r.name === 'generate_lesson')!;
  expect(runs.map((r) => r.name)).toEqual(['generate_lesson', 'ask_ai', 'check_answer', 'ask_ai', 'check_answer']);
  expect(runs.slice(1).every((r) => r.trace_id === root.id)).toBe(true);
  const said = runs.map((r) => JSON.stringify([r.inputs, r.outputs]));
  expect(said[1]).toContain('planets');
  expect(said[1]).toContain('oops');
  expect(said[2]).toContain('Invalid JSON');
  expect(said[3]).toContain('previous answer was rejected');
  expect(h.flush).toHaveBeenCalledTimes(1);
});

it('a tracing outage neither fails a lesson nor holds it up', async () => {
  const { sendTraces } = await import('@/lib/ai/tracing');
  vi.spyOn(console, 'log').mockImplementation(() => {});
  h.flush.mockRejectedValueOnce(new Error('down'));
  await sendTraces();
  vi.useFakeTimers();
  h.flush.mockReturnValueOnce(new Promise(() => {}));
  const waiting = sendTraces();
  await vi.advanceTimersByTimeAsync(3000);
  await waiting;
});
