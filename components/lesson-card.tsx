'use client';

import { memo, ViewTransition } from 'react';
import Link, { useLinkStatus } from 'next/link';
import { Loader2, RotateCcw } from 'lucide-react';
import { Lesson } from '@/types/lesson';
import { langOf } from '@/lib/lang';
import { isStale, LESSON_FAILED, REFUSED, REFUSED_TEXT } from '@/lib/lesson-status';
import type { Mark } from '@/lib/marks';
import { Postmark, pressRun, Stamp, STAMPS, toStampType } from './stamp';
import { Sparky } from './sparky';

interface LessonCardProps {
  lesson: Lesson;
  /** Set once the lesson has been finished in this browser. */
  mark?: Mark;
  now: number;
  isRetrying: boolean;
  onRetry: (lessonId: string) => void;
}

export const LessonCard = memo(function LessonCard({ lesson, mark, now, isRetrying, onRetry }: LessonCardProps) {
  const type = toStampType(lesson.lesson_type);
  // Fixed locale and zone keep server and client markup identical.
  const date = new Date(lesson.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });
  const title = <h3 lang={langOf(lesson.title)} className="mt-4 line-clamp-3 text-lg leading-snug" title={lesson.title}>{lesson.title}</h3>;

  if (lesson.status === 'completed') {
    const scored = mark?.total ? `${mark.correct}/${mark.total}` : 'DONE';
    return (
      <Link href={`/lessons/${lesson.id}`} className="group block rounded-lg">
        <div className="relative">
          <ViewTransition name={`stamp-${lesson.id}`} share="morph" default="none">
            <div className="lift"><Stamp type={type} run={pressRun(lesson.id)} /></div>
          </ViewTransition>
          {mark && <div className="pointer-events-none absolute -left-4 bottom-[17%] w-[92%] -rotate-12"><Postmark top="SPARK POST" centre={scored} className="w-full" /></div>}
          <Opening />
        </div>
        {title}
        <p className="mt-1 text-sm text-muted">{STAMPS[type].label}, {date}{mark && <span className="sr-only">. Finished{mark.total ? `, ${mark.correct} of ${mark.total} right` : ''}</span>}</p>
      </Link>
    );
  }

  const refused = lesson.error_message === REFUSED;
  const failed = (lesson.status === 'failed' || isStale(lesson, now)) && !isRetrying;
  return (
    <div>
      <div className={`grid aspect-[2/2.9] place-items-center rounded-lg border-2 border-dashed p-4 text-center ${failed ? 'border-bad bg-bad-soft' : 'border-line'}`}>
        <div>
          <Sparky mood={failed ? 'sad' : 'thinking'} className="mx-auto h-24" />
          <p className={`mt-4 flex items-center justify-center gap-2 font-semibold ${failed ? 'text-bad' : ''}`}>
            {!failed && <Loader2 className="h-4 w-4 animate-spin" />}
            {failed ? 'Returned to sender' : 'In the post'}
          </p>
          {failed && !refused && (
            <button type="button" onClick={() => onRetry(lesson.id)} className="btn btn-quiet mt-4 px-3">
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
          )}
        </div>
      </div>
      {title}
      <p className="mt-1 line-clamp-2 text-sm text-muted">{refused ? REFUSED_TEXT : failed ? LESSON_FAILED : date}</p>
    </div>
  );
});

/** The lesson page has no loading screen, so the stamp itself says it is on its way. */
function Opening() {
  const { pending } = useLinkStatus();
  return (
    <span className={`absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-[#1f2b4d] text-white transition-opacity delay-100 ${pending ? 'opacity-100' : 'opacity-0'}`} aria-hidden="true">
      <Loader2 className="h-5 w-5 animate-spin" />
    </span>
  );
}
