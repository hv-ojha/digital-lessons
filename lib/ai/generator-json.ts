import { traceable } from 'langsmith/traceable';
import type { LessonGenerationResult } from '@/types/lesson';
import { validateFlexibleLesson, type LessonContentV2 } from '@/types/lesson-content-v2';
import { AICallError, callAI } from './unified-call';
import { wrapUserInput } from './prompt-security';
import { getSystemPrompt, getUserPrompt } from './prompts-creative';
import { dropBadVisuals, findProblems, polish } from './lesson-quality';
import { log } from '../observability/logger';
import { sendTraces, tracer } from './tracing';

const MAX_ATTEMPTS = 3;

/** The AI, or its provider's safety filter, judged that this is not for children. */
class RefusedError extends Error {}

interface Job {
  outline: string;
  lessonType?: string;
  lessonId?: string;
  correlationId: string;
}

function parseLesson(text: string): ReturnType<typeof validateFlexibleLesson> & { refused?: boolean } {
  try {
    const json = JSON.parse(text.replace(/```json\s*\n?/g, '').replace(/```\s*$/g, '').trim());
    if (json?.type === 'refused') return { isValid: false, refused: true };
    return validateFlexibleLesson(dropBadVisuals(json));
  } catch (error) {
    return { isValid: false, error: `Invalid JSON: ${(error as Error).message}` };
  }
}

/** Traced, so a reader can see why an answer was sent back. */
const checkAnswer = traceable(
  (text: string) => {
    const { data, error, refused } = parseLesson(text);
    // Read the problems before polishing, so the AI hears about the questions polishing would remove.
    return { data, refused, problems: data ? findProblems(data) : [{ text: error ?? 'Invalid lesson', weight: 1 }] };
  },
  { name: 'check_answer', run_type: 'tool', client: tracer },
);

const cleanTitle = (title: string) =>
  title.replace(/\p{Extended_Pictographic}|\uFE0F|\u200D|^["'\s]+|[!"'\s]+$/gu, '').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Untitled lesson';

async function generateContent({ outline, lessonType, lessonId, correlationId }: Job): Promise<LessonContentV2> {
  let problem: string | undefined;
  let best: { lesson: LessonContentV2; flaws: number } | undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const { text, truncated, blocked } = await callAI({
      operation: 'lesson_content_generation',
      prompt: getUserPrompt(wrapUserInput(outline), lessonType, problem),
      systemPrompt: getSystemPrompt(),
      userInput: outline,
      config: { temperature: 0.3 },
      correlationId,
      lessonId,
      useCache: attempt === 1,
      isCacheable: (answer) => {
        const { data } = parseLesson(answer);
        return !!data && findProblems(data).length === 0;
      },
    }).catch((error) => {
      // A lesson with small flaws is in hand: better than failing because the AI went away while improving it.
      if (best) return { text: '', truncated: false, blocked: false };
      throw error;
    });

    const { data, refused, problems } = await checkAnswer(text);
    if (blocked || refused) throw new RefusedError(blocked ? 'by the provider' : 'by the AI');

    const lesson = data && polish(data);
    const flaws = problems.reduce((sum, { weight }) => sum + weight, 0);

    if (lesson && (!best || flaws < best.flaws)) best = { lesson, flaws };
    if (lesson && flaws === 0) return lesson;

    problem = truncated ? 'It was cut off. Use fewer sections and shorter text.' : problems.map(({ text: t }) => t).join(' ');
    log('warn', 'ai_answer_rejected', { correlationId, lessonId, attempt, problems: problems.length });
  }

  if (!best) throw new Error(`No valid lesson after ${MAX_ATTEMPTS} attempts`);
  return best.lesson;
}

const generate = traceable(
  async function generate(outline: string, lessonType?: string, lessonId?: string): Promise<LessonGenerationResult> {
    const started = Date.now();
    const job: Job = { outline, lessonType, lessonId, correlationId: crypto.randomUUID() };

    try {
      // One request for everything: the free tier counts requests, not words.
      const written = await generateContent(job);
      const title = cleanTitle(written.title);
      const content = { ...written, title };
      log('info', 'lesson_generated', { lessonId, correlationId: job.correlationId, type: content.type, duration: Date.now() - started });
      return { success: true, title, content: JSON.stringify(content), lessonType: content.type };
    } catch (error) {
      if (error instanceof RefusedError) {
        log('info', 'lesson_refused', { lessonId, correlationId: job.correlationId, reason: error.message });
        return { success: false, retryable: false, refused: true };
      }
      log('error', 'lesson_generation_failed', { lessonId, correlationId: job.correlationId, error, duration: Date.now() - started });
      return { success: false, retryable: error instanceof AICallError };
    }
  },
  { name: 'generate_lesson', run_type: 'chain', client: tracer, tags: ['lesson-creation'] },
);

export async function generateLessonJson(outline: string, lessonType?: string, lessonId?: string): Promise<LessonGenerationResult> {
  const result = await generate(outline, lessonType, lessonId);
  await sendTraces();
  return result;
}
