import { z } from 'zod';

export type LessonStatus = 'generating' | 'completed' | 'failed';

/**
 * Zod schema for runtime validation of Lesson data from database
 * Protects against database schema changes and invalid data
 */
export const LessonSchema = z.object({
  id: z.string(),
  title: z.string().min(1, 'Title is required'),
  outline: z.string().min(1, 'Outline is required'),
  status: z.enum(['generating', 'completed', 'failed'], {
    message: 'Invalid lesson status',
  }),
  content: z.string().nullable().optional(),
  error_message: z.string().nullable().optional(),
  // Supabase returns timestamps as ISO strings or Date objects
  created_at: z.union([z.string(), z.date()]).transform(val =>
    typeof val === 'string' ? val : val.toISOString()
  ),
  updated_at: z.union([z.string(), z.date()]).transform(val =>
    typeof val === 'string' ? val : val.toISOString()
  ),
  lesson_type: z.string().nullable().optional(),
  is_json: z.boolean().nullable().optional(),
});

/**
 * TypeScript type inferred from Zod schema
 * Ensures type and schema stay in sync
 */
export type Lesson = z.infer<typeof LessonSchema>;

export interface LessonPage {
  lessons: Lesson[];
  /** Pass back as `before` for the next page; null on the last one. */
  nextCursor: string | null;
}

export type LessonGenerationResult =
  | { success: true; title: string; content: string; lessonType: string }
  /** retryable: the provider failed, so the same request may work later. */
  | { success: false; retryable: boolean; /** Not a topic for children, so never worth trying again. */ refused?: boolean };
