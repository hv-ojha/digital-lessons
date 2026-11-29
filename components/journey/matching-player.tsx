'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { langOf } from '@/lib/lang';
import type { MatchingLesson } from '@/types/lesson-content';
import { LessonImage } from './blocks';
import { JourneyFrame, Platform } from './frame';
import { RouteBar } from './route-bar';
import { Terminus } from './terminus';

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

type Point = { x: number; y: number };
// The thread hangs a little, like string.
const thread = (a: Point, b: Point) => `M${a.x} ${a.y}C${a.x + (b.x - a.x) * 0.35} ${a.y + 26} ${a.x + (b.x - a.x) * 0.65} ${b.y + 26} ${b.x} ${b.y}`;

/** Tie each pair together with string: drag across, or tap one then the other. */
export function MatchingPlayer({ lesson }: { lesson: MatchingLesson }) {
  const { pairs } = lesson;
  const [right, setRight] = useState<string[] | null>(null);
  const [matches, setMatches] = useState<Map<number, number>>(new Map());
  const [left, setLeft] = useState<number | null>(null);
  const [missed, setMissed] = useState<ReadonlySet<number>>(new Set());
  const [message, setMessage] = useState('');

  const start = () => {
    setMatches(new Map());
    setLeft(null);
    setMissed(new Set());
    setMessage('');
    // Shuffled on click, never while rendering, so server and browser agree.
    setRight(shuffle(pairs.map((p) => p.right)));
  };

  if (!right) return <Platform type="matching" title={lesson.title} description={lesson.description} facts={[`${pairs.length} pairs`]} action="Get the string" onStart={start} />;

  if (matches.size === pairs.length) {
    return (
      <Terminus
        type="matching"
        title={lesson.title}
        score={{ correct: pairs.length - missed.size, total: pairs.length }}
        text={`You tied all ${pairs.length} pairs, ${missed.size === 0 ? 'every one first time' : `${pairs.length - missed.size} of them first time`}.`}
        review={[...missed].map((i) => ({ prompt: pairs[i].left, answer: pairs[i].right }))}
        onRestart={start}
      />
    );
  }

  const tie = (l: number, r: number) => {
    if (right[r] === pairs[l].right) {
      setMatches(new Map(matches).set(l, r));
      setMessage(`${pairs[l].left} goes with ${right[r]}.`);
    } else {
      setMissed(new Set(missed).add(l));
      setMessage(`${pairs[l].left} does not go with ${right[r]}. Try another.`);
    }
    setLeft(null);
  };

  return (
    <JourneyFrame title={lesson.title} travelled={(matches.size + 1) / (pairs.length + 1)} board="Tie the pairs">
      <main id="main-content" className="wrap max-w-[920px] flex-1 pb-10 pt-5">
        <div className="letter max-sm:px-4">
          <p className="min-h-[3.2em] font-semibold" aria-live="polite">
            {left !== null ? `Now choose what goes with “${pairs[left].left}”.` : message || 'Drag a string from the left to its partner, or tap one and then the other.'}
          </p>
          <Board pairs={pairs} right={right} matches={matches} left={left} onPick={setLeft} onTie={tie} />
        </div>
      </main>
      <RouteBar done={matches.size} total={pairs.length}>
        <span className="font-semibold tabular-nums">{matches.size} tied</span>
      </RouteBar>
    </JourneyFrame>
  );
}

interface BoardProps {
  pairs: MatchingLesson['pairs'];
  right: string[];
  matches: Map<number, number>;
  left: number | null;
  onPick: (index: number | null) => void;
  onTie: (left: number, right: number) => void;
}

function Board({ pairs, right, matches, left, onPick, onTie }: BoardProps) {
  const board = useRef<HTMLDivElement>(null);
  const loose = useRef<SVGPathElement>(null);
  const drag = useRef<{ id: number; from: number; start: Point; moved: boolean } | null>(null);
  const [ties, setTies] = useState<string[]>([]);
  const taken = new Set(matches.values());

  const measure = useCallback(() => {
    const box = board.current?.getBoundingClientRect();
    if (!box) return;
    const end = (side: string, i: number): Point => {
      const r = board.current!.querySelector(`[data-${side}="${i}"]`)!.getBoundingClientRect();
      return { x: (side === 'left' ? r.right : r.left) - box.left, y: r.top + r.height / 2 - box.top };
    };
    setTies([...matches].map(([l, r]) => thread(end('left', l), end('right', r))));
  }, [matches]);

  useLayoutEffect(measure, [measure]);
  useEffect(() => {
    const observer = new ResizeObserver(measure);
    if (board.current) observer.observe(board.current);
    return () => observer.disconnect();
  }, [measure]);

  const finish = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    loose.current?.setAttribute('d', '');
    if (!d.moved || e.type !== 'pointerup') return;
    const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-right]');
    const r = target && board.current?.contains(target) ? Number(target.dataset.right) : null;
    if (r !== null && !taken.has(r)) onTie(d.from, r);
    else onPick(null);
  };

  const tile = (matched: boolean, active: boolean) =>
    `btn w-full min-h-[60px] justify-between border-2 px-2.5 py-3 text-left text-sm !opacity-100 sm:px-4 sm:text-base ${
      matched ? 'border-good bg-good-soft text-good' : active ? 'border-accent bg-accent/15' : 'border-line bg-surface hover:border-ink'
    }`;

  return (
    <div
      ref={board}
      className="relative mt-4 grid grid-cols-2 gap-x-6 sm:gap-x-28"
      onPointerMove={(e) => {
        const d = drag.current;
        const box = board.current?.getBoundingClientRect();
        if (!d || !box || d.id !== e.pointerId) return;
        const to = { x: e.clientX - box.left, y: e.clientY - box.top };
        if (!d.moved && Math.hypot(to.x - d.start.x, to.y - d.start.y) > 12) {
          d.moved = true;
          board.current!.setPointerCapture(e.pointerId);
        }
        if (d.moved) loose.current?.setAttribute('d', thread(d.start, to));
      }}
      onPointerUp={finish}
      onPointerCancel={finish}
    >
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" fill="none" stroke="#e2472f" strokeWidth="4" strokeLinecap="round" aria-hidden="true">
        {ties.map((d, i) => <path key={i} d={d} />)}
        <path ref={loose} strokeDasharray="2 9" />
      </svg>
      <div className="space-y-3">
        {pairs.map((pair, i) => (
          <button
            key={i}
            type="button"
            data-left={i}
            disabled={matches.has(i)}
            aria-pressed={left === i}
            onClick={() => onPick(left === i ? null : i)}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button !== 0 || drag.current) return;
              const box = board.current!.getBoundingClientRect();
              const r = e.currentTarget.getBoundingClientRect();
              drag.current = { id: e.pointerId, from: i, start: { x: r.right - box.left, y: r.top + r.height / 2 - box.top }, moved: false };
            }}
            className={`touch-pan-y ${tile(matches.has(i), left === i)}`}
          >
            <span lang={langOf(pair.left)} className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
              {pair.image && <LessonImage image={pair.image} />}
              <span className="block">{pair.left}</span>
            </span>
            {matches.has(i) && <Check className="h-5 w-5 shrink-0" aria-label="Matched" />}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {right.map((text, i) => (
          <button key={i} type="button" data-right={i} disabled={taken.has(i)} aria-disabled={left === null || undefined} onClick={() => left !== null && onTie(left, i)} className={tile(taken.has(i), false)}>
            <span lang={langOf(text)} className="min-w-0 [overflow-wrap:anywhere]">{text}</span>
            {taken.has(i) && <Check className="h-5 w-5 shrink-0" aria-label="Matched" />}
          </button>
        ))}
      </div>
    </div>
  );
}
