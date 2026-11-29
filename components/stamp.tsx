import { useId } from 'react';
import { SparkyShape } from './sparky';

export const STAMPS = {
  'ai-decide': { label: 'Sparky picks', note: 'The best format for your topic' },
  quiz: { label: 'Quiz', note: 'Multiple-choice questions' },
  flashcard: { label: 'Flashcards', note: 'Cards to flip and remember' },
  math: { label: 'Math practice', note: 'Problems with hints' },
  reading: { label: 'Reading', note: 'A passage, then questions' },
  interactive: { label: 'Activity', note: 'One step at a time' },
  matching: { label: 'Matching', note: 'Pair up what belongs together' },
  flexible: { label: 'Mixed lesson', note: 'Text, pictures and questions' },
} as const;

export type StampType = keyof typeof STAMPS;

export const toStampType = (type?: string | null): StampType =>
  type && Object.hasOwn(STAMPS, type) ? (type as StampType) : 'flexible';

/** Stable pick per lesson, so a stamp keeps its colours between visits. */
export const pressRun = (id: string) =>
  [...id].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7) % 3;

const R = '#e2472f', B = '#12708f', G = '#2f7d4f', Y = '#f4b223', P = '#e88fa2', S = '#a9d6e5', C = '#fff3d6', N = '#1f2b4d', L = '#b9dc8a';

/** Three printings per design: [sky, ground]. */
const PRESS: Record<StampType, [string, string][]> = {
  'ai-decide': [[Y, R], [S, B], [P, N]],
  quiz: [[B, N], [Y, R], [P, B]],
  flashcard: [[S, B], [Y, G], [P, R]],
  math: [[R, N], [C, B], [L, G]],
  reading: [[P, R], [S, G], [B, N]],
  interactive: [[Y, B], [L, N], [S, B]],
  matching: [[L, G], [P, N], [C, B]],
  flexible: [[S, G], [Y, B], [P, N]],
};

const ring = (n: number, draw: (angle: number) => React.ReactNode) =>
  Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${(360 / n) * i})`}>{draw(i)}</g>);

function Art({ type, ground }: { type: StampType; ground: string }) {
  switch (type) {
    case 'ai-decide':
      return (
        <>
          <circle cx="60" cy="62" r="44" fill={C} />
          <path d="M0 128q60-22 120 0v32H0z" fill={ground} />
          <path d="M0 130q60-16 120-6" stroke={N} strokeWidth="5" fill="none" strokeLinecap="round" />
          <g transform="translate(14 22) scale(.46)"><SparkyShape /></g>
        </>
      );
    case 'quiz': // a peacock spreading its tail
      return (
        <g transform="translate(60 112)">
          {Array.from({ length: 9 }, (_, i) => (
            <g key={i} transform={`rotate(${-80 + i * 20})`}>
              <path d="M0 0C-17-40-15-92 0-94 15-92 17-40 0 0z" fill={i % 2 ? G : '#3f9a63'} />
              <circle cy="-76" r="9" fill={Y} /><circle cy="-75" r="6" fill={B} /><circle cy="-73" r="3" fill={N} />
            </g>
          ))}
          <path d="M-60 34h120v20H-60z" fill={ground} />
          <path d="M-18 36c-6-30 8-34 8-58a10 10 0 0 1 20 0c0 24 14 28 8 58z" fill="#1b86ab" stroke={C} strokeWidth="2" />
          <path d="M0-32v-13m-5 13-4-11m9 11 4-11" stroke={C} strokeWidth="2" />
          <circle cx="3" cy="-22" r="2.2" fill={C} /><path d="m9-25 9 4-9 4z" fill={Y} />
        </g>
      );
    case 'flashcard': // two kites
      return (
        <>
          <path d="M0 118q30-14 60 0t60 0v42H0z" fill={ground} />
          <g transform="translate(74 52) rotate(12)">
            <path d="M0-40 34 0 0 44-34 0z" fill={R} /><path d="M0-40 34 0H0z" fill={C} /><path d="M0 44-34 0H0z" fill={C} />
            <path d="M0-40v84M-34 0q34-26 68 0" stroke={N} strokeWidth="2" fill="none" /><path d="m0 44-9 16h18z" fill={Y} />
          </g>
          <g transform="translate(32 96) rotate(-16) scale(.62)">
            <path d="M0-40 34 0 0 44-34 0z" fill={G} /><path d="M0-40 34 0 0 44z" fill={Y} />
            <path d="M0-40v84M-34 0q34-26 68 0" stroke={N} strokeWidth="3" fill="none" /><path d="m0 44-9 16h18z" fill={P} />
          </g>
          <path d="M74 52Q60 120 104 160M32 96q6 44 46 64" stroke={N} strokeWidth="1.5" fill="none" />
        </>
      );
    case 'math': // abacus
      return (
        <>
          <path d="M0 140h120v20H0z" fill={ground} />
          <rect x="16" y="30" width="88" height="112" rx="4" fill="none" stroke={N} strokeWidth="9" />
          {[[2, Y], [4, G], [1, P], [3, S]].map(([left, color], row) => (
            <g key={row} transform={`translate(20 ${54 + row * 22})`}>
              <path d="M0 0h80" stroke={N} strokeWidth="2.5" />
              {Array.from({ length: 5 }, (_, i) => (
                <ellipse key={i} cx={i < (left as number) ? 9 + i * 11 : 71 - (4 - i) * 11} rx="5.2" ry="9" fill={i < (left as number) ? C : (color as string)} stroke={N} strokeWidth="1.5" />
              ))}
            </g>
          ))}
        </>
      );
    case 'reading': // an open book as a landscape
      return (
        <>
          <circle cx="60" cy="66" r="30" fill={Y} />
          <g transform="translate(60 66)">{ring(12, () => <path d="M0-37v-11" stroke={Y} strokeWidth="5" strokeLinecap="round" />)}</g>
          <path d="m0 112 34-40 26 28 24-34 36 46v48H0z" fill={ground} />
          <path d="M60 104C44 88 24 88 6 96v46c18-8 38-8 54 6 16-14 36-14 54-6V96c-18-8-38-8-54 8z" fill={C} stroke={N} strokeWidth="4" strokeLinejoin="round" />
          <path d="M60 104v44M18 108q16-4 30 4M18 120q16-4 30 4M72 112q14-8 30-4M72 124q14-8 30-4" stroke={N} strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      );
    case 'interactive': // a lattu, the string-wound top
      return (
        <>
          <path d="M0 132h120v28H0z" fill={ground} />
          <ellipse cx="60" cy="136" rx="34" ry="6" fill={N} opacity=".35" />
          <g transform="rotate(9 60 136)">
            <path d="M54 22h12v18H54z" fill={N} /><path d="M20 62c0-16 18-24 40-24s40 8 40 24z" fill={R} />
            <path d="M20 62h80c0 12-6 20-12 27H32c-6-7-12-15-12-27z" fill={C} />
            <path d="M32 89h56c-5 8-11 14-16 20H48c-5-6-11-12-16-20z" fill={G} />
            <path d="M48 109h24l-9 13h-6z" fill={P} /><path d="m57 122 3 15 3-15z" fill={N} />
          </g>
          <path d="M8 84q-6 14 2 28M112 70q8 14 0 30" stroke={N} strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      );
    case 'matching': // a pair of mangoes
      return (
        <>
          <path d="M0 130q60-24 120 0v30H0z" fill={ground} />
          <path d="M58 22c0 18-18 22-22 38M58 22c2 18 22 20 26 36" stroke={N} strokeWidth="4" fill="none" strokeLinecap="round" />
          <path d="M60 26C40 8 20 14 10 28c18 10 38 8 50-2z" fill={G} /><path d="M60 24c14-18 38-16 50 0-18 10-38 10-50 0z" fill="#1d5c48" />
          <path d="M36 58c26-2 32 26 20 48-10 18-32 24-42 8C2 94 12 60 36 58z" fill={Y} />
          <path d="M36 58c-18 2-28 22-26 42 12 0 24-18 26-42z" fill={R} opacity=".75" />
          <path d="M84 56c-26-2-32 26-20 48 10 18 32 24 42 8 12-20 2-54-22-56z" fill="#f7941d" />
          <path d="M84 56c18 2 28 22 26 42-12 0-24-18-26-42z" fill={G} opacity=".8" />
        </>
      );
    default: // the hill train
      return (
        <>
          <circle cx="90" cy="40" r="15" fill={C} />
          <path d="m0 92 32-48 30 40 26-28 32 38v66H0z" fill={ground} />
          <path d="M0 116h120v10H0z" fill={C} /><path d="M6 126h14v34H6zm32 0h14v34H38zm32 0h14v34H70zm32 0h14v34h-14z" fill={C} />
          <path d="M62 84h30v-12h16v42H58V96z" fill={R} /><path d="M66 68h9v16h-9z" fill={N} /><path d="M96 78h8v12h-8z" fill={S} />
          <path d="M4 86h46v28H4z" fill={Y} /><path d="M2 82h50v6H2zM10 92h9v10h-9zm13 0h9v10h-9zm13 0h9v10h-9z" fill={N} />
          {[14, 40, 70, 84, 100].map((x) => <circle key={x} cx={x} cy="114" r="6" fill={N} stroke={C} strokeWidth="2" />)}
          <path d="M70 60q-8-8-16-4-4-12-16-8-8-10-18-4" stroke="#fffdf7" strokeWidth="9" fill="none" strokeLinecap="round" />
        </>
      );
  }
}

export function Stamp({ type, run = 0, className = '' }: { type: StampType; run?: number; className?: string }) {
  const [sky, ground] = PRESS[type][run];
  const clip = useId();
  return (
    <div className={`stamp ${className}`} aria-hidden="true">
      <svg viewBox="0 0 120 180" className="block w-full">
        <clipPath id={clip}><path d="M0 0h120v160H0z" /></clipPath>
        <g clipPath={`url(#${clip})`}>
          <path d="M0 0h120v160H0z" fill={sky} />
          <Art type={type} ground={ground} />
        </g>
        <text x="1" y="176" fontSize="11.5" fontWeight="600" fill={N} fontFamily="var(--font-display)">{STAMPS[type].label}</text>
        <text x="119" y="176" textAnchor="end" fontSize="10" fill={N} fontFamily="var(--font-display)">Spark</text>
      </svg>
    </div>
  );
}

export function Postmark({ top, centre, className = '' }: { top: string; centre: string; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 250 130" className={className} aria-hidden="true" fill="none" stroke={N} strokeWidth="4">
      <circle cx="65" cy="65" r="58" fill="#fffdf7" /><circle cx="65" cy="65" r="36" strokeWidth="2.5" />
      {[38, 56, 74, 92].map((y) => <path key={y} d={`M128 ${y}q15-12 30 0t30 0 30 0 30 0`} strokeLinecap="round" />)}
      <path id={id} d="M21 65a44 44 0 0 1 88 0" stroke="none" />
      <g fill={N} stroke="none" fontFamily="var(--font-display)" fontWeight="700" textAnchor="middle">
        <text fontSize="14" letterSpacing="1.5"><textPath href={`#${id}`} startOffset="50%">{top}</textPath></text>
        <text x="65" y="74" fontSize={centre.length > 4 ? 20 : 26}>{centre}</text>
        <text x="65" y="117" fontSize="11">{'★ ★ ★'}</text>
      </g>
    </svg>
  );
}
