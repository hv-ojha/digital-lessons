export type SparkyMood = 'happy' | 'thinking' | 'cheering' | 'sad';

/** Sparky, a rose-ringed parakeet in profile. Mood only changes the eye, so every pose stays on-model. */
export function SparkyShape({ mood = 'happy' }: { mood?: SparkyMood }) {
  return (
    <g>
      <path d="M62 138 30 226l32-12 44-58z" fill="#1d5c48" />
      <path d="M80 150 58 222l30-20 30-46z" fill="#2f8a5b" />
      <path d="M84 178v24m24-24v24" stroke="#e2472f" strokeWidth="7" strokeLinecap="round" />
      <path d="M72 64c-26 26-36 74-12 104 22 26 70 26 92-2 16-21 16-54 12-104z" fill="#4fae6d" />
      <path d="M164 92c5 40 2 66-14 80-12 10-27 13-41 11 24-21 36-53 35-91z" fill="#b9dc8a" />
      <circle cx="118" cy="66" r="48" fill="#4fae6d" />
      <path d="M72 84c24 26 64 30 92 6" fill="none" stroke="#1f2b4d" strokeWidth="9" strokeLinecap="round" />
      <path d="M71 95c24 25 64 29 92 6" fill="none" stroke="#e88fa2" strokeWidth="7" strokeLinecap="round" />
      <path d="M62 106c28-8 60 2 66 28 4 26-22 46-64 52-16-22-16-56-2-80z" fill="#1d7a55" />
      <path d="M70 160c22-2 40-8 52-20M68 138c22-1 40-5 54-12" fill="none" stroke="#1d5c48" strokeWidth="5" strokeLinecap="round" />
      <path d="M152 44c28-4 44 18 36 50-7-10-18-14-32-13-9-11-11-24-4-37z" fill="#e2472f" />
      <path d="M156 81c10 0 18 2 24 7-6 9-18 12-28 6z" fill="#a72e1e" />
      {mood === 'cheering' ? (
        <path d="M114 62q11-16 22 0" fill="none" stroke="#1f2b4d" strokeWidth="7" strokeLinecap="round" />
      ) : mood === 'sad' ? (
        <>
          <path d="M113 56q11 14 22 0M110 42q10-2 18-10" fill="none" stroke="#1f2b4d" strokeWidth="6" strokeLinecap="round" />
          <path d="M120 72c8 10 9 18 0 18s-8-8 0-18z" fill="#a9d6e5" />
        </>
      ) : (
        <>
          <circle cx="126" cy="58" r="15" fill="#fffdf7" />
          <circle cx={mood === 'thinking' ? 130 : 129} cy={mood === 'thinking' ? 51 : 58} r="7.5" fill="#1f2b4d" />
        </>
      )}
    </g>
  );
}

export function Sparky({ mood, letter, className }: { mood?: SparkyMood; letter?: boolean; className?: string }) {
  return (
    <svg viewBox={letter ? '20 10 270 222' : '20 10 180 222'} className={className} aria-hidden="true">
      {letter && (
        <g transform="translate(166 84) rotate(8)">
          <path d="M0 0h112v72H0z" fill="#fffdf7" />
          <path d="m0 0 56 40L112 0" fill="none" stroke="#12708f" strokeWidth="5" strokeLinejoin="round" />
          <path d="M0 66h16l-4 6H0zm40 0h18l-4 6H36zm40 0h18l-4 6H76z" fill="#e2472f" />
          <path d="M20 66h18l-4 6H16zm40 0h18l-4 6H56zm40 0h12v6H96z" fill="#12708f" />
        </g>
      )}
      <SparkyShape mood={mood} />
    </svg>
  );
}

/** Logo: a postage stamp carrying a spark. Mirrors public/icon.svg. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect x="3" y="3" width="34" height="34" rx="2" fill="#f7941d" stroke="#fffdf7" strokeWidth="5" strokeDasharray="3.4 2.4" />
      <path d="M20 8c1 8 4 11 12 12-8 1-11 4-12 12-1-8-4-11-12-12 8-1 11-4 12-12z" fill="#1f2b4d" />
    </svg>
  );
}
