import { generateLessonJson } from '@/lib/ai/generator-json';
import { completeLesson, failLesson } from '@/lib/db/lessons-server';
import { shouldUseInngest } from '@/lib/execution-mode';
import { inngest } from '@/lib/inngest/client';
import type { LessonGenerationResult } from '@/types/lesson';

/** Stores the outcome of a generation, good or bad. Used by both the sync and the background path. */
export async function saveResult(lessonId: string, result: LessonGenerationResult): Promise<void> {
  await (result.success ? completeLesson(lessonId, result) : failLesson(lessonId, result.refused));
}

/** Writes a lesson: queued in production, inline in local development. */
export async function generateLesson(lessonId: string, outline: string, lessonType: string | null | undefined, attempt: string): Promise<'generating' | 'completed' | 'failed' | 'refused'> {
  try {
    if (shouldUseInngest()) {
      await inngest.send({ name: 'lesson/generate.requested', data: { lessonId, outline, lessonType, attempt } });
      return 'generating';
    }
    const result = await generateLessonJson(outline, lessonType ?? undefined, lessonId);
    await saveResult(lessonId, result);
    return result.success ? 'completed' : result.refused ? 'refused' : 'failed';
  } catch (error) {
    // Nothing will ever pick this lesson up, so do not leave it "generating".
    await failLesson(lessonId);
    throw error;
  }
}
