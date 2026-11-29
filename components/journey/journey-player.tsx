'use client';

import { useEffect, useMemo, useReducer, useRef } from 'react';
import { ArrowLeft, ArrowRight, Lightbulb } from 'lucide-react';
import { currentStop, isRedelivery, score, spokenText, startJourney, toStops, travel, type Journey, type JourneyLesson } from '@/lib/journey';
import { langOf } from '@/lib/lang';
import { Sparky } from '../sparky';
import { Block, Inline, LessonImage } from './blocks';
import { ChoiceList } from './choice-list';
import { JourneyFrame, Platform } from './frame';
import { ListenButton } from './listen-button';
import { RouteBar } from './route-bar';
import { Terminus } from './terminus';

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Plays quizzes, math, activities, reading and mixed lessons: anything that is a row of stops. */
export function JourneyPlayer({ lesson }: { lesson: JourneyLesson }) {
  const stops = useMemo(() => toStops(lesson), [lesson]);
  const [journey, dispatch] = useReducer(travel, stops, startJourney);
  const { position, route, answered, selected } = journey;
  const stop = currentStop(journey);
  const letter = useRef<HTMLHeadingElement>(null);

  // Arriving somewhere new: show the scene, and bring keyboard and screen-reader users along.
  useEffect(() => {
    if (position < 0) return;
    window.scrollTo(0, 0);
    letter.current?.focus({ preventScroll: true });
  }, [position]);

  if (position < 0) {
    const questions = stops.filter((s) => s.kind === 'question').length;
    return (
      <Platform
        type={lesson.type}
        title={lesson.title}
        description={lesson.description}
        facts={[count(stops.length, 'stop'), ...(questions ? [count(questions, 'question')] : [])]}
        action="All aboard"
        onStart={() => dispatch({ type: 'go' })}
      />
    );
  }

  if (!stop) return <End lesson={lesson} journey={journey} onRestart={() => dispatch({ type: 'restart' })} />;

  const question = stop.kind === 'question' ? stop.question : null;
  const last = position === route.length - 1;
  const canGoBack = position > 0 && stops[route[position - 1]].kind === 'read';

  return (
    <JourneyFrame title={lesson.title} travelled={journey.travelled} board={isRedelivery(journey) ? 'Second delivery' : stop.heading || (question ? `Question ${route.slice(0, position + 1).filter((i) => stops[i].kind === 'question').length}` : `Stop ${position + 1}`)}>
      <main id="main-content" className="wrap max-w-[920px] flex-1 pb-10 pt-5">
        {/* Keyed by position, so every arrival is a new letter. */}
        <article key={position} className="letter letter-arrive">
          {/* Beside a question or a paragraph; above anything wider. */}
          <div className={question ? 'flex items-start justify-between gap-4' : stop.kind === 'read' && stop.blocks[0].type === 'text' ? 'float-right ml-4' : 'mb-4 flex justify-end'}>
            <h2 ref={letter} tabIndex={-1} lang={langOf(question?.prompt ?? stop.heading ?? '')} className={question ? 'text-2xl outline-none sm:text-4xl' : 'sr-only'}>
              {question ? <Inline>{question.prompt}</Inline> : stop.heading || `Stop ${position + 1}`}
            </h2>
            <div className="ml-auto shrink-0"><ListenButton text={spokenText(stop)} /></div>
          </div>
          {question ? (
            <QuestionStop key={position} journey={journey} confirm={lesson.type === 'math'} onSelect={(index) => dispatch({ type: 'select', index })} onAnswer={(index) => dispatch({ type: 'answer', index })} />
          ) : (
            <div className="space-y-7 [&>*:not(:first-child)]:clear-both" lang={langOf(stop.heading ?? '')}>{stop.kind === 'read' && stop.blocks.map((block, i) => <Block key={i} block={block} />)}</div>
          )}
        </article>
      </main>

      <RouteBar done={position + 1} total={route.length}>
        {canGoBack && <button type="button" onClick={() => dispatch({ type: 'back' })} className="btn btn-quiet px-4" aria-label="Previous stop"><ArrowLeft className="h-5 w-5" /></button>}
        {question && lesson.type === 'math' && !answered ? (
          <button type="button" disabled={selected === null} onClick={() => selected !== null && dispatch({ type: 'answer', index: selected })} className="btn btn-primary">Check answer</button>
        ) : (
          <button type="button" disabled={!!question && !answered} onClick={() => dispatch({ type: 'go' })} className="btn btn-primary">
            {last ? 'Arrive' : 'Continue'} <ArrowRight className="h-5 w-5" />
          </button>
        )}
      </RouteBar>
    </JourneyFrame>
  );
}

interface QuestionStopProps {
  journey: Journey;
  /** Select first, then check. Without it a tap answers straight away. */
  confirm: boolean;
  onSelect: (index: number) => void;
  onAnswer: (index: number) => void;
}

function QuestionStop({ journey, confirm, onSelect, onAnswer }: QuestionStopProps) {
  const stop = currentStop(journey);
  if (stop?.kind !== 'question') return null;

  const { question: q } = stop;
  const { answered, selected, route, position } = journey;
  const right = q.correctIndex === undefined || selected === q.correctIndex;
  const comesBack = answered && !right && route.indexOf(route[position], position + 1) > 0;
  const message = right ? q.feedback?.correct : q.feedback?.incorrect;
  const rightAnswer = q.answer ?? (q.correctIndex !== undefined ? String(q.options[q.correctIndex]) : undefined);

  return (
    <div className="mt-6 space-y-6">
      {q.image && <LessonImage image={q.image} />}
      {q.hint && !answered && (
        <details className="rounded-xl bg-accent/15 px-5 py-3">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-2 font-semibold"><Lightbulb className="h-5 w-5" /> Show a hint</summary>
          <p className="pb-2"><Inline>{q.hint}</Inline></p>
        </details>
      )}
      <ChoiceList options={q.options} selected={selected} correctIndex={q.correctIndex} revealed={answered} columns={confirm} onSelect={confirm ? onSelect : onAnswer} />
      <div aria-live="polite">
        {answered && (
          <div className="rise flex items-start gap-4 border-t border-line pt-6">
            <Sparky mood={right ? 'cheering' : 'thinking'} className="h-16 shrink-0" />
            <div className="min-w-0">
              <p className={`font-display text-xl font-semibold ${right ? 'text-good' : 'text-bad'}`}>
                {message || (q.correctIndex === undefined ? (q.answer ? `The answer is ${q.answer}.` : 'Answer noted') : right ? 'That is right' : `Not this time. The answer is ${rightAnswer}.`)}
              </p>
              {q.explanation && <p className="mt-1"><Inline>{q.explanation}</Inline></p>}
              {comesBack && <p className="mt-2 font-semibold">This one will be delivered again at the end of the line.</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function End({ lesson, journey, onRestart }: { lesson: JourneyLesson; journey: Journey; onRestart: () => void }) {
  const { total, correct, missed } = score(journey);
  const review = missed.flatMap((i) => {
    const stop = journey.stops[i];
    if (stop.kind !== 'question') return [];
    const { prompt, options, correctIndex, answer } = stop.question;
    return [{ prompt, answer: answer ?? String(options[correctIndex!]) }];
  });
  return <Terminus type={lesson.type} title={lesson.title} score={total ? { correct, total } : undefined} review={review} onRestart={onRestart} />;
}
