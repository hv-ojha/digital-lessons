import { memo } from 'react';

const N = '#1f2b4d', R = '#e2472f', B = '#12708f', G = '#2f7d4f', D = '#1d5c48', Y = '#f4b223', C = '#fff3d6', P = '#e88fa2';
const HEIGHT = 500;

/** Repeatable "random" numbers. Integer arithmetic: Math.sin differs between engines, and server and browser must draw the same world. */
const at = (i: number, range: number) => Math.round(((((i + 1) * 7919) ^ ((i + 3) * 104729)) % 1009) / 1009 * range * 100) / 100;
const each = <T,>(n: number, draw: (i: number) => T) => Array.from({ length: n }, (_, i) => draw(i));

const Palm = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-5 0Q-2-60 12-118l8 3Q10-58 7 0z" fill="#8a5a3c" />
    {[-158, -120, -78, -40, -8, 22].map((r) => <path key={r} transform={`translate(16 -116) rotate(${r})`} d="M0 0Q34-24 74 6 36-2 0 0z" fill={r % 4 ? G : D} />)}
    <circle cx="11" cy="-110" r="5" fill="#8a5a3c" /><circle cx="21" cy="-109" r="5" fill="#8a5a3c" />
  </g>
);
const Tree = ({ x, y, s = 1, c = D }: { x: number; y: number; s?: number; c?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-5 0v-40H5V0z" fill="#8a5a3c" /><ellipse cy="-66" rx="38" ry="40" fill={c} /><ellipse cx="-12" cy="-78" rx="15" ry="13" fill="#fff" opacity=".13" /></g>
);
const Hut = ({ x, y, s = 1, roof = R }: { x: number; y: number; s?: number; roof?: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-44 0v-46h88V0z" fill={C} /><path d="m-58-42 24-38h68l24 38z" fill={roof} /><path d="M-10 0v-30h20V0z" fill={N} /><path d="M-34-34h14v14h-14zm54 0h14v14H20z" fill={Y} /></g>
);
const Fort = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-190 0v-92h380V0z" fill="#d9774b" />{each(13, (i) => <path key={i} d={`M${-190 + i * 30} -92v-16h20v16z`} fill="#d9774b" />)}
    {[-190, 150].map((t) => <g key={t} transform={`translate(${t} 0)`}><path d="M0 0v-150h40V0z" fill="#c9623a" /><path d="M-5-150q0-34 25-42 25 8 25 42z" fill={C} /><path d="M20-192v-18" stroke={N} strokeWidth="3" /><path d="m20-210 20 6-20 6z" fill={R} /></g>)}
    <path d="M-72 0v-128H72V0z" fill="#c9623a" /><path d="M-56-128q0-64 56-78 56 14 56 78z" fill={C} /><path d="M0-206v-26" stroke={N} strokeWidth="3" />
    <path d="M-28 0v-50q0-34 28-40 28 6 28 40V0z" fill={N} /><path d="M-140-30v-24q0-12 12-16 12 4 12 16v24zm256 0v-24q0-12 12-16 12 4 12 16v24z" fill={N} />
  </g>
);
const Temple = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    {[[70, 46, P], [60, 34, Y], [50, 32, B], [40, 30, P], [30, 26, Y]].reduce<{ y: number; el: React.ReactNode[] }>((acc, [w, h, c], i) => ({
      y: acc.y - (h as number),
      el: [...acc.el, <g key={i}><path d={`M${-w} ${acc.y}l4 ${-h}H${(w as number) - 4}l4 ${h}z`} fill={c as string} /><path d={`M${-w} ${acc.y - (h as number)}h${(w as number) * 2}v-5h${-(w as number) * 2}z`} fill={C} /></g>],
    }), { y: 0, el: [] }).el}
    <path d="M-28-168q28-34 56 0z" fill={R} /><path d="M-13 0v-34h26V0z" fill={N} />
  </g>
);
const Lighthouse = ({ x, y, s = 1 }: { x: number; y: number; s?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-34 0-20-190h40L34 0z" fill={C} /><path d="m-31-42 4-44h54l4 44zm7-88 4-44h40l4 44z" fill={R} />
    <path d="M-26-190h52v-8h-52z" fill={N} /><path d="M-16-198v-30h32v30z" fill={Y} /><path d="M-22-228q22-30 44 0z" fill={R} /><path d="M-9 0v-28H9V0z" fill={N} />
  </g>
);
const Boat = ({ x, y, sail = R }: { x: number; y: number; sail?: string }) => (
  <g transform={`translate(${x} ${y})`}><path d="M-34 0h68l-12 18h-44z" fill="#8a5a3c" /><path d="M0-4v-62l38 56z" fill={sail} /><path d="M-5-4v-46l-24 42z" fill={C} /></g>
);

/** A closed shape under a rolling line. */
const ridge = (width: number, base: number, swing: number, step: number, seed: number) =>
  `M0 ${HEIGHT}V${base}${each(Math.ceil(width / step), (i) => `Q${i * step + step / 2} ${base - swing * 0.35 - at(i + seed, swing)} ${(i + 1) * step} ${base - at(i + seed + 50, swing * 0.25)}`).join('')}V${HEIGHT}z`;

const FAR = 3600, MID = 4800, NEAR = 7200;

const Far = memo(function Far() {
  return (
    <svg viewBox={`0 0 ${FAR} ${HEIGHT}`} className="scene-layer">
      <path d={ridge(FAR, 330, 210, 300, 3)} fill="#8fb7c4" /><path d={ridge(FAR, 360, 130, 240, 9)} fill="#5f9aa0" />
      {each(7, (i) => <path key={i} className="scene-cloud" transform={`translate(${200 + i * 520 + at(i, 160)} ${50 + at(i + 4, 90)})`} d="M0 34h150a22 22 0 0 0-30-28 34 34 0 0 0-62-8A26 26 0 0 0 20 12 16 16 0 0 0 0 34z" fill="#fffdf7" opacity=".85" />)}
    </svg>
  );
});

const Mid = memo(function Mid() {
  return (
    <svg viewBox={`0 0 ${MID} ${HEIGHT}`} className="scene-layer">
      <path d={ridge(MID * 0.76, 385, 150, 260, 21)} fill="#4f9a62" />
      {/* tea terraces */}
      {each(5, (i) => <path key={i} d={`M${120 + i * 14} ${372 - i * 18}q150 ${-44 + i * 4} 320 0`} stroke="#3f8552" strokeWidth="7" fill="none" strokeLinecap="round" />)}
      <path d={`M${MID * 0.72} ${HEIGHT}V392q60-14 130 6H${MID}V${HEIGHT}z`} fill="#1b86ab" />
      {each(16, (i) => <path key={i} d={`M${3660 + (i % 8) * 140 + at(i, 50)} ${414 + Math.floor(i / 8) * 26}q14-8 28 0t28 0`} stroke="#a9d6e5" strokeWidth="4" fill="none" strokeLinecap="round" />)}
      <Temple x={1080} y={372} s={0.95} /><Fort x={2260} y={380} s={0.95} />
      {each(16, (i) => <Tree key={i} x={420 + i * 205 + at(i, 90)} y={392} s={0.55 + at(i + 7, 0.35)} c={i % 3 ? '#2f7d4f' : '#3f9a63'} />)}
      <Boat x={3860} y={400} /><Boat x={4180} y={418} sail={Y} /><Boat x={4620} y={404} sail={P} />
      <path d="M4300 402q70-44 190 0z" fill={G} /><Lighthouse x={4420} y={386} s={0.95} />
    </svg>
  );
});

const Near = memo(function Near() {
  return (
    <svg viewBox={`0 0 ${NEAR} ${HEIGHT}`} className="scene-layer">
      <path d={`M0 ${HEIGHT}V412${each(24, (i) => `q150 ${i % 2 ? 14 : -18} 300 0`).join('')}V${HEIGHT}z`} fill="#2f7d4f" />
      {each(26, (i) => <path key={i} d={`M${60 + i * 270 + at(i, 80)} 424q50-10 110 0`} stroke="#3f9a63" strokeWidth="8" fill="none" strokeLinecap="round" />)}
      {each(9, (i) => <Hut key={i} x={340 + i * 640 + at(i, 200)} y={416} s={0.8 + at(i + 3, 0.25)} roof={[R, B, '#d9774b'][i % 3]} />)}
      {each(17, (i) => <Palm key={i} x={120 + i * 415 + at(i + 2, 130)} y={420} s={0.9 + at(i, 0.5)} />)}
      {each(11, (i) => <Tree key={i} x={520 + i * 610 + at(i + 9, 140)} y={418} s={0.9} c={i % 2 ? D : G} />)}
      {each(6, (i) => <path key={i} transform={`translate(${900 + i * 1080} 418)`} d="M-40 0q4-44 40-50 36 6 40 50z" fill={Y} />)}
      {/* embankment, sleepers, rail */}
      <path d={`M0 440h${NEAR}v60H0z`} fill="#8a5a3c" /><path d={`M0 436h${NEAR}v10H0z`} fill="#c99a6b" />
      <path d={`M0 433h${NEAR}`} stroke={N} strokeWidth="5" /><path d={`M4 442h${NEAR}`} stroke="#5b3a26" strokeWidth="9" strokeDasharray="12 22" />
    </svg>
  );
});

const Wheel = ({ x, r }: { x: number; r: number }) => (
  <g transform={`translate(${x} ${-r})`}><g className="scene-wheel"><circle r={r} fill={N} /><circle r={r * 0.62} fill={R} /><path d={`M${-r * 0.6} 0h${r * 1.2}M0 ${-r * 0.6}v${r * 1.2}`} stroke={C} strokeWidth="2.5" /><circle r={r * 0.2} fill={C} /></g></g>
);

const Coach = ({ x, body, band }: { x: number; body: string; band: string }) => (
  <g transform={`translate(${x} 0)`}>
    <path d="M0-92h172v74H0z" fill={body} /><path d="M0-40h172v10H0z" fill={band} /><path d="M-6-92q0-16 16-16h152q16 0 16 16z" fill={N} />
    {each(4, (i) => <rect key={i} x={14 + i * 39} y={-80} width="27" height="28" rx="4" fill={Y} stroke={N} strokeWidth="3" />)}
    <path d="M-14-22H0v6h-14z" fill={N} /><Wheel x={36} r={15} /><Wheel x={136} r={15} />
  </g>
);

const Train = memo(function Train() {
  return (
    <svg viewBox="-20 -190 660 192" className="scene-train">
      {each(3, (i) => <circle key={i} className="scene-puff" style={{ animationDelay: `${i * 190}ms` }} cx="576" cy="-142" r={13 + i * 3} fill="#fffdf7" />)}
      <Coach x={0} body={G} band={C} /><Coach x={194} body={Y} band={R} />
      <g transform="translate(388 0)">
        <path d="M-12-22H6v6h-18z" fill={N} /><path d="M0-112h74v94H0z" fill={R} /><path d="M-8-112q4-14 18-14h62q12 0 14 14z" fill={N} /><path d="M14-98h44v36H14z" fill={Y} stroke={N} strokeWidth="3" />
        <path d="M74-78h126q28 0 28 30v30H74z" fill={R} /><path d="M104-78h9v60h-9zm52 0h9v60h-9z" fill={Y} /><path d="M176-78v-42h24v42z" fill={N} /><path d="M170-130h36l-6 14h-24z" fill={N} />
        <path d="M122-78v-16q12-12 24 0v16z" fill={Y} /><circle cx="226" cy="-50" r="11" fill={C} stroke={N} strokeWidth="3" /><path d="m216-18 34 18h-46z" fill={N} /><path d="M0-22h216v8H0z" fill={N} />
        <Wheel x={34} r={22} /><Wheel x={92} r={22} /><Wheel x={150} r={22} /><Wheel x={196} r={13} />
      </g>
    </svg>
  );
});

// Where in the journey each sky is at its fullest.
const SKIES = [
  { at: 0, top: '#f6cfae', low: '#f3b08f' },
  { at: 0.16, top: '#fbe6c0', low: '#f6d3a8' },
  { at: 0.34, top: '#a9d6e5', low: '#d3eaef' },
  { at: 0.56, top: '#f7dfa8', low: '#f4c98a' },
  { at: 0.76, top: '#f2a15f', low: '#f4c45a' },
  { at: 0.88, top: '#8a4a5c', low: '#e08a5a' },
  { at: 1, top: '#1b2748', low: '#31436f' },
];

/** 0 to 1: how far the scene at `p` is into sky `i`, so neighbouring skies cross-fade. */
const skyOpacity = (p: number, i: number) => (i === 0 ? 1 : Math.min(1, Math.max(0, (p - SKIES[i - 1].at) / (SKIES[i].at - SKIES[i - 1].at))));

/** Only the upper sky, so no star lands on a hill. */
const Stars = ({ opacity }: { opacity: number }) => (
  <svg className="scene-stars" viewBox="0 0 1200 150" preserveAspectRatio="xMidYMin slice" style={{ opacity }}>
    {each(46, (i) => <circle key={i} cx={at(i, 1200)} cy={at(i + 60, 150)} r={0.8 + at(i + 9, 1.6)} fill={C} />)}
  </svg>
);

interface LandscapeProps {
  /** Distance travelled, 0 to 1. Changing it makes the train travel; otherwise nothing moves. */
  progress: number;
  /** Time of day, if it should differ from the distance. */
  time?: number;
  travelling?: boolean;
  train?: boolean;
  className?: string;
}

export function Landscape({ progress, time = progress, travelling = false, train = true, className = '' }: LandscapeProps) {
  const layer = { transform: `translate3d(calc((100cqw - 100%) * ${progress.toFixed(4)}), 0, 0)` };
  const night = skyOpacity(time, SKIES.length - 1);
  return (
    <div className={`scene ${className}`} data-travelling={travelling} aria-hidden="true">
      {SKIES.map((sky, i) => (
        <div key={sky.at} className="scene-sky" style={{ opacity: skyOpacity(time, i), background: `linear-gradient(${sky.top} 0 55%, ${sky.low} 55%)` }} />
      ))}
      <div className="scene-sun" style={{ transform: `translate3d(${(12 + time * 70).toFixed(1)}cqw, ${Math.round((0.46 - Math.sin(Math.PI * Math.min(1, time * 1.15)) * 0.38) * 100)}cqh, 0)`, opacity: 1 - night }} />
      <div className="scene-strip" style={layer}><Far /></div>
      <div className="scene-strip" style={layer}><Mid /></div>
      <div className="scene-strip" style={layer}><Near /></div>
      <div className="scene-sky" style={{ opacity: night * 0.5, background: '#14203f' }} />
      <Stars opacity={night} />
      <div className="scene-moon" style={{ opacity: night }} />
      {train && <Train />}
    </div>
  );
}
