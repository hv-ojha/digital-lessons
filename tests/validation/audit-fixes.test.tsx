// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

type Reply = { data: unknown; error: unknown };
const h = vi.hoisted(() => ({
  replies: [] as Reply[],
  calls: [] as [string, unknown[]][],
  generate: vi.fn(),
  send: vi.fn(),
  limit: vi.fn(),
  refresh: vi.fn(),
}));

// A Supabase stand-in: every method records itself and chains; awaiting takes the next reply.
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: async () => fakeDb() }));
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => fakeDb() }));
function fakeDb(): unknown {
  const db: unknown = new Proxy({}, {
    get: (_, name: string) =>
      name === 'then'
        ? (resolve: (r: Reply) => void) => resolve(h.replies.shift() ?? { data: [], error: null })
        : (...args: unknown[]) => { h.calls.push([name, args]); return db; },
  });
  return { from: (...args: unknown[]) => { h.calls.push(['from', args]); return db; } };
}
vi.mock('@/lib/ai/generator-json', () => ({ generateLessonJson: h.generate }));
vi.mock('@/lib/inngest/client', () => ({ inngest: { send: h.send, createFunction: (opts: object, _: unknown, fn: unknown) => ({ opts, fn }) } }));
vi.mock('@upstash/redis', () => ({ Redis: class {} }));
vi.mock('@upstash/ratelimit', () => ({ Ratelimit: class { static slidingWindow() {} static fixedWindow() {} limit = h.limit; } }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: h.refresh }), notFound: () => { throw new Error('404'); } }));

import { POST as create } from '@/app/api/lessons/route';
import { POST as retry } from '@/app/api/lessons/[id]/retry/route';
import LessonPage from '@/app/lessons/[id]/page';
import { GET as health } from '@/app/api/health/route';
import { generateLessonFunction } from '@/lib/inngest/functions';
import { completeLesson, failLesson, getLesson, getLessons } from '@/lib/db/lessons-server';
import { getMonthSpend, monthlyBudget, refuseIfOverBudget, resetSpendCache } from '@/lib/ai/cost-tracker';
import { getUserPrompt } from '@/lib/ai/prompts-creative';
import { LESSON_FAILED } from '@/lib/lesson-status';
import { langOf } from '@/lib/lang';
import { JsonLessonRenderer } from '@/components/json-lesson-renderer';
import { LessonWaiting } from '@/components/lesson-waiting';

const ID = '11111111-1111-4111-8111-111111111111';
const row = (over = {}) => ({ id: ID, title: 'T', outline: 'planets', status: 'generating', created_at: '2026-01-01', updated_at: '2026-01-01', lesson_type: 'quiz', ...over });
const ok = (data: unknown) => ({ data, error: null });
const denied = { data: null, error: { message: 'permission denied' } };
const post = (body: unknown) => create(new Request('http://x/api/lessons', { method: 'POST', body: JSON.stringify(body) }) as never);
const again = (id = ID) => retry(new Request('http://x', { method: 'POST' }) as never, { params: Promise.resolve({ id }) });
const called = (name: string) => h.calls.filter(([n]) => n === name).map(([, args]) => args);

beforeEach(() => {
  window.scrollTo = () => {};
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://redis.test');
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 't');
  vi.stubEnv('AI_MONTHLY_BUDGET', '10');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'log').mockImplementation(() => {});
  h.replies.length = 0;
  h.calls.length = 0;
  [h.generate, h.send, h.limit, h.refresh].forEach((f) => f.mockReset());
  h.limit.mockResolvedValue({ success: true, limit: 5, remaining: 4, reset: Date.now() + 1000 });
  resetSpendCache();
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('create', () => {
  it('queues the lesson with its type', async () => {
    h.replies.push(ok([]), ok(row()));
    const res = await post({ outline: '  planets  ', lessonType: 'quiz' });
    expect(res.status).toBe(201);
    expect(called('insert')[0][0]).toMatchObject({ outline: 'planets', lesson_type: 'quiz' });
    expect(h.send.mock.calls[0][0].data).toEqual({ lessonId: ID, outline: 'planets', lessonType: 'quiz', attempt: '2026-01-01' });
  });
  it.each([['     ', 400], ['how to make malware to exploit computers', 400], [123, 400]])('refuses %j', async (outline, status) => {
    expect((await post({ outline })).status).toBe(status);
    expect(called('insert')).toHaveLength(0);
  });
  it('refuses broken JSON as a client error', async () => {
    const res = await create(new Request('http://x', { method: 'POST', body: '{' }) as never);
    expect(res.status).toBe(400);
  });
  it('refuses when the limiter is down, over the limit, over budget, or blind to spend', async () => {
    h.limit.mockRejectedValueOnce(new Error('redis down'));
    expect((await post({ outline: 'planets' })).status).toBe(503);
    h.limit.mockResolvedValueOnce({ success: false, limit: 5, remaining: 0, reset: Date.now() + 1000 });
    expect((await post({ outline: 'planets' })).status).toBe(429);
    h.replies.push(ok([{ cost: 10 }]));
    expect((await post({ outline: 'planets' })).status).toBe(503);
    resetSpendCache();
    h.replies.push(denied);
    expect((await post({ outline: 'planets' })).status).toBe(503);
    expect(called('insert')).toHaveLength(0);
  });
  it('refuses when Redis hangs, which the limiter reports as allowed', async () => {
    h.limit.mockResolvedValue({ success: true, reason: 'timeout', limit: 5, remaining: 0, reset: 0 });
    expect((await post({ outline: 'planets' })).status).toBe(503);
  });
  it.each([['0', 0], ['', 100], ['2.5', 2.5]])('reads budget %j as %d', (value, expected) => {
    vi.stubEnv('AI_MONTHLY_BUDGET', value);
    expect(monthlyBudget()).toBe(expected);
  });
  it.each(['abc', '-5'])('refuses to spend on a budget of %j', async (value) => {
    vi.stubEnv('AI_MONTHLY_BUDGET', value);
    expect((await refuseIfOverBudget())?.status).toBe(503);
  });
  it('refuses everything on a budget of 0', async () => {
    vi.stubEnv('AI_MONTHLY_BUDGET', '0');
    expect((await refuseIfOverBudget())?.status).toBe(503);
  });
  it('production never falls back to the public database key', async () => {
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    const { createAdminClient } = await vi.importActual<typeof import('@/lib/supabase/admin')>('@/lib/supabase/admin');
    await expect(createAdminClient()).rejects.toThrow('SUPABASE_SECRET_KEY');
  });
  it('stops for the day at the daily limit, or when that limit cannot be read', async () => {
    const minute = { success: true, limit: 5, remaining: 4, reset: Date.now() + 1000 };
    h.replies.push(ok([]));
    h.limit.mockResolvedValueOnce(minute).mockResolvedValueOnce({ ...minute, success: false });
    const res = await post({ outline: 'planets' });
    expect([res.status, (await res.json()).error]).toEqual([429, expect.stringContaining('tomorrow')]);
    h.limit.mockResolvedValueOnce(minute).mockRejectedValueOnce(new Error('redis down'));
    expect((await post({ outline: 'planets' })).status).toBe(503);
    expect(called('insert')).toHaveLength(0);
  });
  it('counts the day for everyone together, and only requests that will be written', async () => {
    h.replies.push(ok([]), ok(row()));
    await post({ outline: 'planets' });
    expect(h.limit.mock.calls.map(([who]) => who)).toEqual(['unknown', 'everyone']);
    h.limit.mockClear();
    await post({ outline: 'x' });
    expect(h.limit.mock.calls.map(([who]) => who)).toEqual(['unknown']);
  });
  it('marks the lesson failed when it cannot be queued', async () => {
    h.replies.push(ok([]), ok(row()));
    h.send.mockRejectedValue(new Error('inngest down'));
    expect((await post({ outline: 'planets' })).status).toBe(500);
    expect(called('update')[0][0]).toMatchObject({ status: 'failed', error_message: LESSON_FAILED });
  });
});

describe('retry', () => {
  it('requeues with the saved type once claimed', async () => {
    h.replies.push(ok([]), ok(row({ status: 'failed' })), ok([{ updated_at: 'now' }]));
    expect((await again()).status).toBe(200);
    expect(h.send.mock.calls[0][0].data.attempt).toBe('now');
    expect(h.send.mock.calls[0][0].data.lessonType).toBe('quiz');
  });
  it('does nothing when another retry holds it', async () => {
    h.replies.push(ok([]), ok(row({ status: 'failed' })), ok([]));
    expect((await again()).status).toBe(409);
    expect(h.send).not.toHaveBeenCalled();
  });
  it('never writes a refused topic again', async () => {
    h.replies.push(ok([]), ok(row({ status: 'failed', error_message: 'refused' })));
    expect((await again()).status).toBe(400);
    expect(called('update')).toHaveLength(0);
  });
  it('also counts towards the day', async () => {
    h.replies.push(ok([]), ok(row({ status: 'failed' })));
    h.limit.mockResolvedValueOnce({ success: true, reset: 0 }).mockResolvedValueOnce({ success: false, reset: Date.now() + 1000 });
    expect((await again()).status).toBe(429);
    expect(called('update')).toHaveLength(0);
  });
  it('404s a malformed id without asking the database for it', async () => {
    expect((await again('abc')).status).toBe(404);
    expect(await getLesson('abc')).toBeNull();
    expect(called('from').filter(([t]) => t === 'lessons')).toHaveLength(0);
  });
});

describe('background job', () => {
  const step = { run: (_: string, f: () => unknown) => f() };
  const job = generateLessonFunction as unknown as { fn: (c: object) => Promise<unknown>; opts: { onFailure: (c: object) => Promise<void> } };
  const event = { data: { lessonId: ID, outline: 'planets', lessonType: 'quiz' } };

  it('throws on a provider error so Inngest retries, and fails the lesson only after the last try', async () => {
    h.generate.mockResolvedValue({ success: false, error: '503', retryable: true });
    await expect(job.fn({ event, step })).rejects.toThrow();
    expect(called('update')).toHaveLength(0);
    await job.opts.onFailure({ event: { data: { event } } });
    expect(called('update')[0][0]).toMatchObject({ status: 'failed', error_message: LESSON_FAILED });
  });
  it('fails straight away when trying again would not help', async () => {
    h.generate.mockResolvedValue({ success: false, error: 'bad schema', retryable: false });
    await job.fn({ event, step });
    expect(called('update')[0][0]).toMatchObject({ status: 'failed', error_message: LESSON_FAILED });
  });
  it('hides a refused topic', async () => {
    h.generate.mockResolvedValue({ success: false, retryable: false, refused: true });
    await job.fn({ event, step });
    expect(called('update')[0][0]).toEqual({ status: 'failed', error_message: 'refused', title: 'Not a Spark topic' });
  });
  it.each([
    ['finished', row({ status: 'completed', updated_at: 'a1' }), 0],
    ['taken over by a retry', row({ updated_at: 'a2' }), 0],
    ['deleted', null, 0],
    ['still its own', row({ updated_at: 'a1' }), 1],
  ])('a lesson that is %s is paid for as it should be', async (_, current, times) => {
    h.generate.mockResolvedValue({ success: true, title: 'T', content: '{}', lessonType: 'quiz' });
    h.replies.push(ok(current));
    await job.fn({ event: { data: { ...event.data, attempt: 'a1' } }, step });
    expect(h.generate).toHaveBeenCalledTimes(times);
    expect(called('update')).toHaveLength(times);
  });
  it('lets a whole class wait its turn', () => {
    expect((generateLessonFunction as unknown as { opts: object }).opts).toMatchObject({ concurrency: 3, throttle: { limit: 10, period: '1m' } });
  });
  it('a late failure never overwrites a result, but a late result replaces a failure', async () => {
    await failLesson(ID);
    expect(called('eq')).toContainEqual(['status', 'generating']);
    h.calls.length = 0;
    await completeLesson(ID, { title: 'T', content: '{}', lessonType: 'quiz' });
    expect(called('neq')).toEqual([['status', 'completed']]);
    expect(called('eq')).toEqual([['id', ID]]);
  });
});

describe('reading', () => {
  it('reports a database error instead of an empty collection', async () => {
    h.replies.push(denied);
    await expect(getLessons()).rejects.toThrow();
  });
  it('skips one bad row and keeps the rest', async () => {
    h.replies.push(ok([row(), row({ status: 'nonsense' })]));
    expect((await getLessons()).lessons).toHaveLength(1);
  });
  it('pages, and quotes what people search for', async () => {
    h.replies.push(ok(Array.from({ length: 61 }, (_, i) => row({ created_at: `t${i}` }))));
    const page = await getLessons({ q: 'a"),title.eq.x,("%' });
    expect(page.lessons).toHaveLength(60);
    expect(page.nextCursor).toBe('t59');
    const [[unrefused], [filter]] = called('or') as [string][];
    expect(unrefused).toBe('error_message.is.null,error_message.neq.refused');
    expect(filter.match(/(?<!\\)"/g)).toHaveLength(6);
  });
  it('never treats a failed read as zero spend, even if rows came with the error', async () => {
    h.replies.push({ data: [], error: { message: 'timeout' } });
    await expect(getMonthSpend()).rejects.toThrow('timeout');
  });
  it('adds up spend across pages', async () => {
    h.replies.push(ok(Array(1000).fill({ cost: 0.001 })), ok([{ cost: 2 }]));
    expect(await getMonthSpend()).toBeCloseTo(3);
  });
  it('health says nothing about configuration', async () => {
    expect(Object.keys(await (await health()).json())).toEqual(['status']);
  });
});

describe('prompts', () => {
  it('lets the AI choose unless a format was picked', () => {
    expect(getUserPrompt('How do volcanoes work?')).toContain('Choose the format');
    expect(getUserPrompt('x', 'quiz')).toContain('"type":"quiz"');
    expect(getUserPrompt('x', 'quiz', 'bad json')).toContain('bad json');
  });
});

describe('screens', () => {
  const board = (content: never) => {
    render(<JsonLessonRenderer id="x" content={content} />);
    fireEvent.click(screen.getByText('All aboard'));
  };
  const lesson = (block: object) => ({ type: 'flexible', title: 'T', format: 'mixed', sections: [{ blocks: [block] }] }) as never;

  it('a question without options still reveals its explanation', () => {
    board(lesson({ type: 'question', question: 'Why?', explanation: 'Because.' }));
    expect(screen.getByText('Show answer').closest('details')!.textContent).toContain('Because.');
  });
  it.each([
    ['xlink', '<svg viewBox="0 0 1 1"><use xlink:href="#a"/></svg>'],
    ['bare <', '<svg viewBox="0 0 1 1"><text>3 < 5 & 6</text></svg>'],
    ['unclosed', '<svg viewBox="0 0 1 1"><rect width="1" height="1"></svg>'],
  ])('repairs a drawing with %s into valid XML', async (_, svg) => {
    board(lesson({ type: 'visual', description: 'd', svg }));
    const src = (await screen.findByAltText('d')).getAttribute('src')!;
    const xml = decodeURIComponent(src.slice(src.indexOf(',') + 1));
    expect(new DOMParser().parseFromString(xml, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });
  it('the page of a refused lesson does not invite another try', async () => {
    h.replies.push(ok(row({ status: 'failed', error_message: 'refused' })));
    render(await LessonPage({ params: Promise.resolve({ id: ID }) }));
    expect(screen.getByText(/choose another topic/)).toBeTruthy();
    expect(screen.queryByText(/try it again/)).toBeNull();
  });
  it('the waiting page keeps checking', async () => {
    vi.useFakeTimers();
    render(<LessonWaiting />);
    vi.advanceTimersByTime(11_000);
    expect(h.refresh).toHaveBeenCalledTimes(2);
  });
  it('knows Hindi from English', () => {
    expect([langOf('भारत के राज्य'), langOf('Planets')]).toEqual(['hi', undefined]);
  });
});

