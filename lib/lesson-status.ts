/** A job still "generating" after this long has died: three tries of at most 5 minutes each, and the waits between them. */
export const STALE_AFTER_MS = 30 * 60 * 1000;

/** Public text for any failure. The real error only goes to the logs. */
export const LESSON_FAILED = 'Spark could not write this lesson.';

/** Stored as the error of a lesson whose topic is not for children. Such lessons are not listed and cannot be retried. */
export const REFUSED = 'refused';
export const REFUSED_TITLE = 'Not a Spark topic';
export const REFUSED_TEXT = 'Spark cannot write a lesson about that. Please choose another topic.';

export const isStale = (lesson: { status: string; updated_at: string }, now: number) =>
  lesson.status === 'generating' && now - Date.parse(lesson.updated_at) > STALE_AFTER_MS;
