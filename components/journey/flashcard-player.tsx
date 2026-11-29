'use client';

import { useRef, useState } from 'react';
import { Check, RotateCcw } from 'lucide-react';
import { langOf } from '@/lib/lang';
import type { FlashcardLesson } from '@/types/lesson-content';
import { LessonImage, PictureDisc } from './blocks';
import { JourneyFrame, Platform } from './frame';
import { ListenButton } from './listen-button';
import { RouteBar } from './route-bar';
import { Terminus } from './terminus';

const THROW_AT = 110;

/** Turn a card, then throw it: right if you knew it, left to see it again before the journey ends. */
export function FlashcardPlayer({ lesson }: { lesson: FlashcardLesson }) {
  const all = lesson.cards.map((_, i) => i);
  const [queue, setQueue] = useState<number[] | null>(null);
  const [again, setAgain] = useState<ReadonlySet<number>>(new Set());
  const [flipped, setFlipped] = useState(false);
  const [turn, setTurn] = useState(0);

  const restart = () => {
    setQueue(all);
    setAgain(new Set());
    setFlipped(false);
  };

  if (!queue) {
    return <Platform type="flashcard" title={lesson.title} description={lesson.description} facts={[`${all.length} ${all.length === 1 ? 'card' : 'cards'}`]} action="Open the mailbag" onStart={restart} />;
  }

  const total = all.length;
  if (queue.length === 0) {
    return (
      <Terminus
        type="flashcard"
        title={lesson.title}
        score={{ correct: total - again.size, total }}
        text={`You knew ${total - again.size} of ${total} first time${again.size ? `, and kept going until you knew ${again.size === 1 ? 'the last one' : 'the rest'}` : ''}. Come back tomorrow and see how many you remember.`}
        review={[...again].map((i) => ({ prompt: lesson.cards[i].front, answer: lesson.cards[i].back }))}
        onRestart={restart}
      />
    );
  }

  const index = queue[0];
  const card = lesson.cards[index];
  const done = total - queue.length;

  const decide = (known: boolean) => {
    setQueue(known ? queue.slice(1) : [...queue.slice(1), index]);
    if (!known) setAgain(new Set(again).add(index));
    setFlipped(false);
    setTurn(turn + 1);
  };

  return (
    <JourneyFrame title={lesson.title} travelled={(done + 1) / (total + 1)} board={again.has(index) ? 'Second delivery' : `Card ${done + 1}`}>
      <main id="main-content" className="wrap max-w-[920px] flex-1 pb-8 pt-5">
        <div className="relative">
          {/* The rest of the bag, so the pile visibly shrinks. */}
          {[2, 1].filter((n) => n < queue.length).map((n) => <div key={n} className="absolute inset-0 rounded-3xl bg-surface shadow-letter" style={{ transform: `translateY(${n * 9}px) scale(${1 - n * 0.025})` }} aria-hidden="true" />)}
          <ThrowableCard key={turn} canThrow={flipped} onThrow={decide}>
            <button
              type="button"
              onClick={() => setFlipped(!flipped)}
              aria-label={flipped ? `Answer: ${card.back}. Turn back to the question` : `Question: ${card.front}. ${card.hint ? `Hint: ${card.hint}. ` : ''}Turn the card over`}
              className="flip block w-full rounded-3xl"
              data-flipped={flipped}
            >
              <span className="flip-inner">
                <span className="flip-face flash-face bg-surface">
                  <span className="airmail absolute inset-x-0 top-0 h-3" />
                  <span lang={langOf(card.front)} className="font-display text-3xl font-semibold leading-snug [overflow-wrap:anywhere] sm:text-5xl sm:leading-tight">{card.front}</span>
                  {card.hint && <span className="text-muted">Hint: {card.hint}</span>}
                  <span className="text-sm font-semibold text-muted">Say it first, then tap to turn over</span>
                </span>
                <span className="flip-face flip-back flash-face bg-accent text-[#1f2b4d]">
                  <span lang={langOf(card.back)} className="font-display text-3xl font-semibold leading-snug [overflow-wrap:anywhere] sm:text-5xl sm:leading-tight">{card.back}</span>
                  {card.image ? <LessonImage image={card.image} /> : card.picture && <PictureDisc name={card.picture} className="h-32 w-32 sm:h-36 sm:w-36" />}
                  <span className="text-sm font-semibold">Throw right if you knew it, left if not</span>
                </span>
              </span>
            </button>
          </ThrowableCard>
        </div>
        <p className="sr-only" aria-live="polite">{flipped ? `Answer: ${card.back}` : ''}</p>
        <div className="mt-8 flex justify-center"><ListenButton key={`${turn}-${flipped}`} text={flipped ? card.back : card.front} /></div>
      </main>
      <RouteBar done={done} total={total}>
        {flipped ? (
          <>
            <button type="button" onClick={() => decide(false)} className="btn btn-quiet px-4"><RotateCcw className="h-5 w-5" /> Again</button>
            <button type="button" onClick={() => decide(true)} className="btn btn-primary"><Check className="h-5 w-5" /> Knew it</button>
          </>
        ) : (
          <button type="button" onClick={() => setFlipped(true)} className="btn btn-primary">Turn over</button>
        )}
      </RouteBar>
    </JourneyFrame>
  );
}

function ThrowableCard({ canThrow, onThrow, children }: { canThrow: boolean; onThrow: (known: boolean) => void; children: React.ReactNode }) {
  const card = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; t: number; dx: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const gone = useRef(false);

  // Written straight to the element: a render per pointer move would drop frames.
  const place = (dx: number, transition: string) => {
    if (!card.current) return;
    card.current.style.transition = transition;
    card.current.style.transform = dx ? `translate3d(${dx}px, 0, 0) rotate(${dx / 28}deg)` : '';
  };

  const end = (event: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== event.pointerId) return;
    const velocity = d.dx / Math.max(1, event.timeStamp - d.t);
    const thrown = event.type === 'pointerup' && (Math.abs(d.dx) > THROW_AT || (Math.abs(d.dx) > 24 && Math.abs(velocity) > 0.5));
    if (!thrown) return place(0, 'transform 220ms var(--ease-out)');
    gone.current = true;
    place(Math.sign(d.dx) * window.innerWidth, 'transform 260ms var(--ease-out)');
    // The next card replaces this one, so the throw never delays anyone.
    setTimeout(() => onThrow(d.dx > 0), 160);
  };

  return (
    <div
      ref={card}
      className="letter-arrive relative touch-pan-y"
      onPointerDown={(e) => {
        dragged.current = false;
        if (canThrow && !gone.current && e.isPrimary && e.button === 0 && !drag.current) drag.current = { id: e.pointerId, x: e.clientX, t: e.timeStamp, dx: 0, moved: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        d.dx = e.clientX - d.x;
        if (!d.moved && Math.abs(d.dx) > 8) {
          d.moved = true;
          dragged.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (d.moved) place(d.dx, 'none');
      }}
      onPointerUp={end}
      onPointerCancel={end}
      // A drag must not also turn the card over.
      onClickCapture={(e) => {
        if (dragged.current) {
          e.stopPropagation();
          e.preventDefault();
        }
      }}
    >
      {children}
    </div>
  );
}
