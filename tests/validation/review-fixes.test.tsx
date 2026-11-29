// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  generate: vi.fn(),
  modelText: vi.fn(),
  cacheSet: vi.fn(),
  cacheGet: vi.fn(),
  withContent: vi.fn(),
  status: vi.fn(),
}));
vi.mock('@/lib/ai/models/factory', () => ({ getModelProvider: () => ({ getModelName: () => 'gemini-4-hydrogen', generateText: h.modelText }) }));
vi.mock('@/lib/ai/semantic-cache', () => ({ aiCache: { get: h.cacheGet, set: h.cacheSet } }));
vi.mock('@/lib/db/lessons-server', () => ({ completeLesson: h.withContent, failLesson: h.status }));
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: async () => ({ from: () => ({ insert: async () => ({ error: null }) }) }) }));

import { generateLessonJson } from '@/lib/ai/generator-json';
import { generateLessonFunction } from '@/lib/inngest/functions';
import { calculateCost } from '@/lib/ai/cost-tracker';
import { validateFlexibleLesson } from '@/types/lesson-content-v2';
import { PostcardForm } from '@/components/postcard-form';
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
import { JsonLessonRenderer } from '@/components/json-lesson-renderer';
import { LessonSchema } from '@/components/structured-data';
import { LessonCard } from '@/components/lesson-card';

const VALID = JSON.stringify({ type: 'quiz', title: 'T', questions: [{ question: 'Q', options: ['a', 'b'], correctIndex: 0, explanation: 'E' }] });
const reply = (text: string) => ({ text, model: 'gemini-4-hydrogen', tokensUsed: { input: 1, output: 1, cached: 0 }, truncated: false });
const step = { run: (_: string, f: () => unknown) => f() };

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  Object.values(h).forEach((f) => f.mockReset());
  h.cacheGet.mockResolvedValue(null);
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('generation', () => {
  it('#1 the background job uses the chosen type, not the lesson id', async () => {
    h.modelText.mockImplementation(async () => reply(VALID));
    await (generateLessonFunction as unknown as { fn: (c: object) => Promise<unknown> }).fn({ event: { id: 'e', name: 'n', data: { lessonId: 'uuid-1', outline: 'planets', lessonType: 'quiz' } }, step, attempt: 0 });
    const prompt = h.modelText.mock.calls.at(-1)![0].prompt;
    expect(prompt).toContain('"type":"quiz"');
    expect(prompt).not.toContain('uuid-1');
    expect(h.withContent.mock.calls[0][1].lessonType).toBe('quiz');
  });

  it('#5 #6 every attempt wraps the raw topic and carries the security rules', async () => {
    h.modelText.mockResolvedValueOnce(reply('not json')).mockResolvedValueOnce(reply(VALID));
    await generateLessonJson('The solar system: 3 < 5', 'quiz');
    expect(h.modelText).toHaveBeenCalledTimes(2);
    for (const [{ prompt, systemPrompt }] of h.modelText.mock.calls) {
      expect(prompt).toContain('<user_input>\nThe solar system: 3 < 5\n</user_input>');
      expect(systemPrompt).toContain('SECURITY INSTRUCTIONS');
    }
  });

  it('#15 caches only valid answers, keyed by model', async () => {
    h.modelText.mockResolvedValueOnce(reply('not json')).mockResolvedValueOnce(reply(VALID));
    await generateLessonJson('planets', 'quiz');
    expect(h.cacheSet.mock.calls.map((c) => c[2].text)).not.toContain('not json');
    h.cacheSet.mockClear();
    h.modelText.mockResolvedValueOnce(reply(VALID));
    await generateLessonJson('planets', 'quiz');
    expect(h.cacheSet.mock.calls.map((c) => c[2].text)).toContain(VALID);
    expect(h.cacheSet.mock.calls[0][1].model).toBe('gemini-4-hydrogen');
  });

  it('retries only when the provider failed, not when its answers were bad', async () => {
    h.modelText.mockRejectedValue(new Error('503'));
    expect(await generateLessonJson('planets')).toEqual({ success: false, retryable: true });
    h.modelText.mockReset().mockImplementation(async () => reply('not json'));
    expect(await generateLessonJson('planets')).toEqual({ success: false, retryable: false });
    expect(h.modelText).toHaveBeenCalledTimes(3);
  });

  it('does not keep what the fallback model wrote', async () => {
    h.modelText.mockResolvedValueOnce({ ...reply(VALID), model: 'gemini-3.5-flash-lite' });
    expect(await generateLessonJson('planets', 'quiz')).toMatchObject({ success: true });
    expect(h.cacheSet).not.toHaveBeenCalled();
  });

  it.each([['the AI', reply('```json\n{"type":"refused"}\n```')], ['the provider', { ...reply(''), blocked: true }]])('a refusal by %s ends it at once, and is not kept', async (_, answer) => {
    h.modelText.mockResolvedValue(answer);
    expect(await generateLessonJson('planets', 'quiz')).toEqual({ success: false, retryable: false, refused: true });
    expect(h.modelText).toHaveBeenCalledTimes(1);
    expect(h.cacheSet).not.toHaveBeenCalled();
  });

  it('#14 rejects empty lessons', () => {
    for (const c of [{ type: 'quiz', questions: [] }, { type: 'flashcard', cards: [] }, { type: 'math', problems: [] }, { type: 'flexible', format: 'mixed', sections: [] }])
      expect(validateFlexibleLesson({ title: 'T', ...c }).isValid, c.type).toBe(false);
  });

  it('#16 prices Gemini 4 Hydrogen per million tokens', () => {
    expect(calculateCost('gemini-4-hydrogen', 1e6, 1e6)).toBeCloseTo(9);
    expect(calculateCost('gemini-4-hydrogen', 1e6, 0, 1e6)).toBeCloseTo(0.075);
    expect(calculateCost('unknown', 1e6, 1e6)).toBeCloseTo(9);
  });
});

describe('screens', () => {
  it('#2 offers only formats the generator can make', () => {
    render(<PostcardForm onPosted={() => {}} />);
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label')!.split(':')[0])).toEqual(['Sparky picks', 'Quiz', 'Flashcards', 'Math practice', 'Mixed lesson']);
  });

  it.each([['failed', /could not be written/], ['refused', /choose another topic/]])('#8 says so when generation %s, and keeps the text', async (status, message) => {
    vi.stubGlobal('fetch', async () => ({ ok: true, status: 201, json: async () => ({ status }) }));
    render(<PostcardForm onPosted={() => {}} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'volcanoes' } });
    fireEvent.click(screen.getByText('Post lesson'));
    await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
    expect((screen.getByRole('textbox') as HTMLTextAreaElement).value).toBe('volcanoes');
    vi.unstubAllGlobals();
  });

  it('#3 never puts a generated drawing in the page as markup', () => {
    const { container } = render(<JsonLessonRenderer id="x" content={{ type: 'flexible', title: 'T', format: 'mixed', sections: [{ blocks: [{ type: 'visual', description: 'Sun & moon', svg: '<svg viewBox="0 0 1 1"><image href=x onerror=alert(1) /><text>a & b</text></svg>' }] }] }} />);
    fireEvent.click(screen.getByText('All aboard'));
    expect(container.querySelector('main image')).toBeNull();
    expect(container.innerHTML).not.toContain('onerror=alert');
    expect(screen.getByAltText('Sun & moon').getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
  });

  it('#23 a title cannot break out of the structured-data script', () => {
    const { container } = render(<LessonSchema title={'</script><img src=x onerror=alert(1)>'} description="d" url="u" datePublished="2026-01-01" dateModified="2026-01-01" />);
    expect(container.querySelector('script')!.innerHTML).not.toContain('</script>');
    expect(JSON.parse(container.querySelector('script')!.innerHTML).name).toContain('</script>');
  });

  it('#12 offers a retry when a lesson has been generating too long', () => {
    const lesson = { id: 'i', title: 'T', outline: 'o', status: 'generating' as const, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
    const at = (min: number) => Date.parse(lesson.updated_at) + min * 60_000;
    const { rerender } = render(<LessonCard lesson={lesson} now={at(29)} isRetrying={false} onRetry={() => {}} />);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<LessonCard lesson={lesson} now={at(31)} isRetrying={false} onRetry={() => {}} />);
    expect(screen.getByRole('button', { name: /Try again/ })).toBeTruthy();
  });

  it('a refused lesson says so and cannot be retried', () => {
    render(<LessonCard lesson={{ id: 'i', title: 'Not a Spark topic', outline: 'o', status: 'failed', error_message: 'refused', created_at: '2026-01-01', updated_at: '2026-01-01' }} now={0} isRetrying={false} onRetry={() => {}} />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText(/choose another topic/)).toBeTruthy();
  });

  it('#20 keeps the stamp colours from the collection', async () => {
    const lesson = { id: 'lesson-b', title: 'T', outline: 'o', status: 'completed' as const, lesson_type: 'quiz', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z' };
    const sky = (c: Element) => c.querySelector('.stamp svg > g > path')!.getAttribute('fill');
    for (const key of ['lesson-a', 'lesson-b', 'lesson-c']) {
      const card = render(<LessonCard lesson={{ ...lesson, id: key }} now={0} isRetrying={false} onRetry={() => {}} />);
      const page = render(<JsonLessonRenderer id={key} content={JSON.parse(VALID)} />);
      await waitFor(() => expect(page.container.querySelector('.stamp')).toBeTruthy());
      expect(sky(page.container)).toBe(sky(card.container));
    }
  });
});
