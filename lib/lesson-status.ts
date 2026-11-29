/** A job still "generating" after this long has died; Inngest runs stop at 5 minutes. */
export const STALE_AFTER_MS = 10 * 60 * 1000;

/** Public text for any failure. The real error only goes to the logs. */
export const LESSON_FAILED = 'Spark could not write this lesson.';

export const isStale = (lesson: { status: string; updated_at: string }, now: number) =>
  lesson.status === 'generating' && now - Date.parse(lesson.updated_at) > STALE_AFTER_MS;
