import { langOf } from '@/lib/lang';
import { describeDiagram, type Diagram, type PictureName } from '@/types/diagram';
import { Picture } from '../picture';

// Soft grounds from the stamp inks. The picture on them carries the colour.
const GROUNDS = ['#fbe3bd', '#d3eaef', '#dcebc4', '#f8d6dd', '#f6d3a8', '#cfe0ea'];

const Disc = ({ picture, n, className = 'h-16 w-16 sm:h-20 sm:w-20' }: { picture?: PictureName; n: number; className?: string }) => (
  <span className={`grid shrink-0 place-items-center rounded-full font-display text-2xl font-semibold text-[#1f2b4d] ${className}`} style={{ background: GROUNDS[n % GROUNDS.length] }}>
    {picture ? <Picture name={picture} className="h-[70%] w-[70%]" /> : n + 1}
  </span>
);

const Label = ({ children, className = '' }: { children: string; className?: string }) => (
  <span lang={langOf(children)} className={`text-sm font-semibold leading-snug [overflow-wrap:anywhere] sm:text-base ${className}`}>{children}</span>
);

/** Positions on a circle, as percentages of a square. Rounded, so server and browser agree. */
const around = (i: number, n: number, radius: number) => {
  const angle = (i / n) * 2 * Math.PI - Math.PI / 2;
  return { x: Math.round((50 + radius * Math.cos(angle)) * 10) / 10, y: Math.round((50 + radius * Math.sin(angle)) * 10) / 10 };
};

function Cycle(cycle: Extract<Diagram, { kind: 'cycle' }>) {
  // A ring of more than three does not fit a phone, so there it is a list that says it starts again.
  if (cycle.steps.length === 3) return <Ring {...cycle} />;
  return (
    <>
      <div className="max-sm:hidden"><Ring {...cycle} /></div>
      <div className="sm:hidden">
        <Steps kind="steps" steps={cycle.steps} />
        <p className="mt-4 border-t-2 border-line pt-3 text-sm font-semibold">Then back to: {cycle.steps[0].label}</p>
      </div>
    </>
  );
}

function Ring({ steps }: Extract<Diagram, { kind: 'cycle' }>) {
  const n = steps.length;
  const R = 34;
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[560px]">
      <svg viewBox="0 0 100 100" className="absolute inset-0 text-accent" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {steps.map((_, i) => {
          // From a little after one stop to a little before the next, clockwise.
          const gap = n > 4 ? 0.36 : 0.3;
          const from = around(i + gap, n, R);
          const to = around(i + 1 - gap, n, R);
          const turn = ((i + 1 - gap) / n) * 360;
          return (
            <g key={i}>
              <path d={`M${from.x} ${from.y}A${R} ${R} 0 0 1 ${to.x} ${to.y}`} />
              <path transform={`translate(${to.x} ${to.y}) rotate(${Math.round(turn)})`} d="M-3-2.4 0 0l-3 2.4" />
            </g>
          );
        })}
      </svg>
      {steps.map((step, i) => {
        const { x, y } = around(i, n, R);
        return (
          <div key={i} className="absolute flex w-[34%] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 text-center sm:w-[30%]" style={{ left: `${x}%`, top: `${y}%` }}>
            <Disc picture={step.picture} n={i} className="h-14 w-14 sm:h-20 sm:w-20" />
            <Label>{step.label}</Label>
          </div>
        );
      })}
    </div>
  );
}

function Steps({ steps }: Extract<Diagram, { kind: 'steps' }>) {
  return (
    <div className="grid gap-x-2 gap-y-1 sm:grid-cols-[repeat(auto-fit,minmax(120px,1fr))] sm:gap-y-6">
      {steps.map((step, i) => (
        <div key={i} className="relative flex items-center gap-4 pb-5 last:pb-0 sm:flex-col sm:pb-0 sm:text-center">
          <Disc picture={step.picture} n={i} />
          <Label>{step.label}</Label>
          {i < steps.length - 1 && (
            <svg viewBox="0 0 20 20" className="absolute bottom-0 left-[22px] h-5 w-5 rotate-90 text-accent sm:bottom-auto sm:left-auto sm:right-[-14px] sm:top-[30px] sm:rotate-0" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 10h13m-6-6 6 6-6 6" /></svg>
          )}
        </div>
      ))}
    </div>
  );
}

function Compare({ left, right }: Extract<Diagram, { kind: 'compare' }>) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {[left, right].map((side, i) => (
        <div key={i} className="rounded-2xl p-5 text-[#1f2b4d]" style={{ background: GROUNDS[i] }}>
          <div className="flex items-center gap-4">
            {side.picture && <Picture name={side.picture} className="h-16 w-16 shrink-0" />}
            <span lang={langOf(side.label)} className="font-display text-xl font-semibold leading-tight">{side.label}</span>
          </div>
          <ul className="mt-3 space-y-1.5">
            {side.points.map((point, p) => <li key={p} lang={langOf(point)} className="flex gap-2.5 leading-snug"><span className="mt-[0.45em] h-2 w-2 shrink-0 rounded-full bg-[#1f2b4d]" />{point}</li>)}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Parts({ whole, parts }: Extract<Diagram, { kind: 'parts' }>) {
  return (
    <div className="grid items-center gap-6 sm:grid-cols-[auto_1fr] sm:gap-10">
      <div className="flex flex-col items-center gap-2 text-center">
        <Disc picture={whole.picture} n={1} className={whole.picture ? 'h-36 w-36 sm:h-44 sm:w-44' : 'hidden'} />
        <Label className="font-display !text-xl">{whole.label}</Label>
      </div>
      <ul className="relative space-y-3 border-l-4 border-accent pl-8">
        {parts.map((part, i) => (
          <li key={i} className="relative">
            <span className="absolute -left-8 top-[0.7em] h-1 w-6 rounded bg-accent" />
            <Label>{part.label}</Label>
            {part.note && <p lang={langOf(part.note)} className="text-[15px] leading-snug text-muted">{part.note}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A railway line, because that is what a timeline is. */
function Timeline({ events }: Extract<Diagram, { kind: 'timeline' }>) {
  return (
    <ol>
      {events.map((event, i) => (
        <li key={i} className="relative grid grid-cols-[4rem_minmax(0,1fr)] gap-x-9 pb-6 last:pb-0 sm:grid-cols-[6rem_1fr]">
          {i < events.length - 1 && <span className="absolute bottom-[-0.9rem] left-[calc(4rem+16px)] top-[0.9rem] w-1 bg-accent sm:left-[calc(6rem+16px)]" />}
          <span className="absolute left-[calc(4rem+9px)] top-[0.35rem] h-[18px] w-[18px] rounded-full border-4 border-accent bg-surface sm:left-[calc(6rem+9px)]" />
          <span className="pt-0.5 text-right font-display font-semibold tabular-nums leading-snug">{event.when}</span>
          <span className="flex items-start gap-3">
            {event.picture && <Picture name={event.picture} className="-mt-1 h-10 w-10 shrink-0 max-sm:hidden" />}
            <Label className="!font-medium">{event.label}</Label>
          </span>
        </li>
      ))}
    </ol>
  );
}

// Hides the noise in 0.1 + 0.2.
const tidy = (value: number) => Number(value.toFixed(6));

function NumberLine({ from, to, step, marks }: Extract<Diagram, { kind: 'numberline' }>) {
  const place = (value: number) => `${tidy(((value - from) / (to - from)) * 100)}%`;
  const ticks = Array.from({ length: Math.floor(tidy((to - from) / step)) + 1 }, (_, i) => tidy(from + i * step));
  const every = Math.ceil(ticks.length / 11);
  return (
    <div className="px-3 py-2 sm:px-6">
      <div className="relative h-24">
        <div className="absolute inset-x-[-8px] top-16 h-1 rounded bg-ink" />
        {ticks.map((tick, i) => (
          <span key={tick} className="absolute top-[3.6rem] flex -translate-x-1/2 flex-col items-center" style={{ left: place(tick) }}>
            <span className="h-4 w-1 rounded bg-ink" />
            {i % every === 0 && <span className={`mt-1 text-sm font-semibold tabular-nums ${i % (every * 2) ? 'max-sm:hidden' : ''}`}>{tick}</span>}
          </span>
        ))}
        {[...marks].sort((a, b) => a.at - b.at).map((mark, i) => (
          <span key={i} className={`absolute flex -translate-x-1/2 flex-col items-center ${i % 2 ? 'top-0' : 'top-6'}`} style={{ left: place(mark.at) }}>
            <span className="whitespace-nowrap rounded-md bg-accent px-2 py-0.5 text-sm font-semibold text-[#1f2b4d]" style={{ transform: `translateX(${tidy(50 - ((mark.at - from) / (to - from)) * 100)}%)` }}>{mark.label || mark.at}</span>
            <span className={`w-0.5 bg-accent ${i % 2 ? 'h-9' : 'h-3'}`} />
            <span className="-mt-0.5 h-3 w-3 rounded-full bg-accent" />
          </span>
        ))}
      </div>
    </div>
  );
}

function Graph({ bars, unit }: Extract<Diagram, { kind: 'graph' }>) {
  const max = Math.max(...bars.map((bar) => bar.value));
  return (
    <div className="space-y-3">
      {unit && <p className="text-sm text-muted">Measured in {unit}</p>}
      {bars.map((bar, i) => (
        <div key={i} className="grid items-center gap-x-4 gap-y-1 sm:grid-cols-[9rem_1fr]">
          <Label>{bar.label}</Label>
          <span className="flex items-center gap-3">
            <span className="h-8 rounded-md" style={{ width: `${tidy((bar.value / max) * 72)}%`, minWidth: '4px', background: ['#12708f', '#f7941d', '#2f7d4f', '#e2472f'][i % 4] }} />
            <span className="whitespace-nowrap text-sm font-semibold tabular-nums">{bar.value.toLocaleString('en-IN')}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function Fraction({ fractions }: Extract<Diagram, { kind: 'fraction' }>) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
      {fractions.map(({ shaded, parts }, f) => (
        <div key={f} className="flex flex-col items-center gap-3">
          <svg viewBox="-52 -52 104 104" className="h-32 w-32 sm:h-36 sm:w-36" stroke="#1f2b4d" strokeWidth="3" strokeLinejoin="round">
            {parts === 1 ? <circle r="48" fill={shaded ? '#f7941d' : '#fffdf7'} /> : Array.from({ length: parts }, (_, i) => {
              const at = (k: number) => [Math.sin((k / parts) * 2 * Math.PI), -Math.cos((k / parts) * 2 * Math.PI)].map((v) => (v * 48).toFixed(2)).join(' ');
              return <path key={i} d={`M0 0 ${at(i)}A48 48 0 0 1 ${at(i + 1)}z`} fill={i < shaded ? '#f7941d' : '#fffdf7'} />;
            })}
          </svg>
          <span className="flex flex-col items-center font-display text-2xl font-semibold leading-none tabular-nums"><span>{shaded}</span><span className="my-1 h-0.5 w-8 rounded bg-ink" /><span>{parts}</span></span>
        </div>
      ))}
    </div>
  );
}

const draw = (d: Diagram) => {
  switch (d.kind) {
    case 'cycle': return <Cycle {...d} />;
    case 'steps': return <Steps {...d} />;
    case 'compare': return <Compare {...d} />;
    case 'parts': return <Parts {...d} />;
    case 'timeline': return <Timeline {...d} />;
    case 'numberline': return <NumberLine {...d} />;
    case 'graph': return <Graph {...d} />;
    case 'fraction': return <Fraction {...d} />;
  }
};

/** The AI supplies facts; every line, colour and position is decided here. */
export function DiagramFigure({ diagram, caption }: { diagram: Diagram; caption?: string }) {
  return (
    <figure>
      <div role="img" aria-label={describeDiagram(diagram)} className="rounded-2xl border-2 border-line p-4 sm:p-7">{draw(diagram)}</div>
      {caption && <figcaption className="mt-3 text-center text-sm text-muted">{caption}</figcaption>}
    </figure>
  );
}
