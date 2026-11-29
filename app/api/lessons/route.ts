import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { isTopicAllowed } from '@/lib/ai/prompt-security';
import { LESSON_FORMATS } from '@/lib/ai/prompts-creative';
import { refuseToSpend, serverError } from '@/lib/api';
import { createLesson, getLessons } from '@/lib/db/lessons-server';
import { generateLesson } from '@/lib/lesson-generation-service';
import { REFUSED_TEXT } from '@/lib/lesson-status';
import { refuseIfLimited } from '@/lib/rate-limit';

const createSchema = z.object({
  outline: z.string().trim().min(5, 'Write at least 5 characters.').max(500, 'Write at most 500 characters.'),
  lessonType: z.enum(LESSON_FORMATS).nullish(),
});

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  before: z.iso.datetime({ offset: true }).optional(),
});

/** GET /api/lessons?q=&before= - a page of lessons, newest first */
export async function GET(request: NextRequest) {
  try {
    const refused = await refuseIfLimited(request, 'read');
    if (refused) return refused;

    const query = listSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!query.success) return NextResponse.json({ error: 'Invalid search.' }, { status: 400 });

    return NextResponse.json(await getLessons(query.data));
  } catch (error) {
    return serverError('lessons_list_failed', error);
  }
}

/** POST /api/lessons - create a lesson and start writing it */
export async function POST(request: NextRequest) {
  try {
    const refused = await refuseToSpend(request);
    if (refused) return refused;

    const input = createSchema.safeParse(await request.json().catch(() => null));
    if (!input.success) return NextResponse.json({ error: input.error.issues[0].message }, { status: 400 });

    const { outline, lessonType } = input.data;
    if (!isTopicAllowed(outline)) {
      return NextResponse.json({ error: REFUSED_TEXT }, { status: 400 });
    }

    // Last, so a request that was refused anyway does not use up the day.
    const full = await refuseIfLimited(request, 'daily');
    if (full) return full;

    const { id, title, updated_at } = await createLesson(`Lesson: ${outline.slice(0, 40)}...`, outline, lessonType);
    const status = await generateLesson(id, outline, lessonType, updated_at);
    return NextResponse.json({ id, title, status }, { status: 201 });
  } catch (error) {
    return serverError('lesson_create_failed', error);
  }
}
