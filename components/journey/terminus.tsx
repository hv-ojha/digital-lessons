'use client';

import { useContext, useEffect } from 'react';
import { RotateCcw } from 'lucide-react';
import { langOf } from '@/lib/lang';
import { saveMark } from '@/lib/marks';
import { Sparky } from '../sparky';
import { Postmark, pressRun, Stamp, type StampType } from '../stamp';
import { JourneyFrame, LessonId } from './frame';
import { HomeLink } from './home-link';

interface TerminusProps {
  type: StampType;
  title: string;
  /** First-try score; omit when nothing in the lesson is marked right or wrong. */
  score?: { correct: number; total: number };
  text?: string;
  /** Questions missed the first time, with their answers. */
  review?: { prompt: string; answer: string }[];
  onRestart: () => void;
}

/** Journey's end: the stamp is cancelled, and the postmark is kept in the collection. */
export function Terminus({ type, title, score, text, review = [], onRestart }: TerminusProps) {
  const id = useContext(LessonId);
  const { correct, total } = score ?? {};
  useEffect(() => {
    if (id) saveMark(id, { correct, total });
  }, [id, correct, total]);

  const share = score ? score.correct / score.total : 1;
  return (
    <JourneyFrame title={title} travelled={1} board="Journey's end">
      <main id="main-content" className="wrap max-w-[920px] pb-20 pt-6">
        <div className="letter rise [--delay:260ms]" role="status">
          <div className="flex flex-col items-center gap-10 sm:flex-row sm:gap-14">
            <div className="relative ml-10 w-44 shrink-0 sm:ml-12 sm:w-56">
              <Stamp type={type} run={pressRun(id)} />
              <div className="postmark-land absolute -left-12 bottom-14 w-[112%]">
                <Postmark top="SPARK POST" centre={score ? `${score.correct}/${score.total}` : 'DONE'} className="w-full" />
              </div>
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <Sparky mood="cheering" className="mx-auto h-20 sm:mx-0" />
              <h2 className="mt-4 text-4xl sm:text-5xl">{share === 1 ? 'First-class work' : share >= 0.7 ? 'Stamped and delivered' : 'You made it'}</h2>
              <p className="mt-3 text-muted">
                {text ?? (score
                  ? `You got ${score.correct} of ${score.total} right first time. ${share === 1 ? 'Every answer was correct.' : 'Travel again tomorrow and see how many you remember.'}`
                  : 'You reached the last stop. Your stamp is postmarked in your collection.')}
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3 sm:justify-start">
                <button type="button" onClick={onRestart} className="btn btn-primary"><RotateCcw className="h-5 w-5" /> Travel again</button>
                <HomeLink className="btn btn-quiet">All lessons</HomeLink>
              </div>
            </div>
          </div>
        </div>

        {review.length > 0 && (
          <section className="letter mt-5">
            <h2 className="text-2xl">Take these home with you</h2>
            <dl className="mt-4 divide-y divide-line">
              {review.map(({ prompt, answer }, i) => (
                <div key={i} className="grid gap-x-8 gap-y-1 py-4 sm:grid-cols-[3fr_2fr]">
                  <dt lang={langOf(prompt)}>{prompt}</dt>
                  <dd lang={langOf(answer)} className="font-semibold text-good">{answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </main>
    </JourneyFrame>
  );
}
