import { NextRequest, NextResponse } from 'next/server';
import { refuseToSpend, serverError } from '@/lib/api';
import { claimLessonForRetry, getLesson } from '@/lib/db/lessons-server';
import { REFUSED, REFUSED_TEXT } from '@/lib/lesson-status';
import { refuseIfLimited } from '@/lib/rate-limit';
import { generateLesson } from '@/lib/lesson-generation-service';

/** POST /api/lessons/[id]/retry - write a failed or stuck lesson again */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const refused = await refuseToSpend(request);
    if (refused) return refused;

    const { id } = await params;
    const lesson = await getLesson(id);
    if (!lesson) return NextResponse.json({ error: 'Lesson not found' }, { status: 404 });

    if (lesson.error_message === REFUSED) return NextResponse.json({ error: REFUSED_TEXT }, { status: 400 });

    const full = await refuseIfLimited(request, 'daily');
    if (full) return full;

    const attempt = await claimLessonForRetry(id);
    if (!attempt) {
      return NextResponse.json({ error: 'This lesson is finished or already being written.' }, { status: 409 });
    }

    return NextResponse.json({ id, status: await generateLesson(id, lesson.outline, lesson.lesson_type, attempt) });
  } catch (error) {
    return serverError('lesson_retry_failed', error);
  }
}
