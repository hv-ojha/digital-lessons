import { NextRequest, NextResponse } from 'next/server';
import { serverError } from '@/lib/api';
import { getLesson } from '@/lib/db/lessons-server';

/** GET /api/lessons/[id] */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const lesson = await getLesson((await params).id);
    return lesson ? NextResponse.json(lesson) : NextResponse.json({ error: 'Lesson not found' }, { status: 404 });
  } catch (error) {
    return serverError('lesson_read_failed', error);
  }
}
