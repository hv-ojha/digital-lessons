'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Check } from 'lucide-react';
import { DiagramFigure } from './diagram';
import { Picture } from '../picture';
import type { PictureName } from '@/types/diagram';
import type { ImageData } from '@/types/lesson-content';
import type { ContentBlock } from '@/types/lesson-content-v2';

/**
 * An <img> never runs scripts, so a hostile drawing is harmless. Images must be strict XML while
 * AI drawings are only loosely HTML, so the browser's own parser repairs them first.
 */
function svgToSrc(svg: string) {
  const element = new DOMParser().parseFromString(svg, 'text/html').querySelector('svg');
  return element && `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(element))}`;
}

function Drawing({ svg, description }: { svg: string; description: string }) {
  // undefined: not parsed yet (there is no DOMParser on the server); null: no usable drawing.
  const [src, setSrc] = useState<string | null>();
  useEffect(() => setSrc(svgToSrc(svg)), [svg]);

  if (src === null) return <p className="rounded-xl bg-paper p-6">{description}</p>;
  return (
    // Generated diagrams assume a white page, so they keep one in dark mode.
    <div className="mx-auto min-h-48 max-w-lg rounded-xl bg-white p-4 ring-1 ring-line">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt={description} className="w-full" onError={() => setSrc(null)} />}
    </div>
  );
}

function Markdown({ children, className = '' }: { children: string; className?: string }) {
  return (
    <div className={`prose max-w-[68ch] ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{children}</ReactMarkdown>
    </div>
  );
}

const MARKS = /\*\*(\S(?:.*?\S)??)\*\*|(?<![\w*])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?![\w*])|`([^`\n]+)`/g;

/** A line with **bold**, *emphasis* or `code`. Not a Markdown parser: that would read the answer "- 5" as a list and show 5. */
export function Inline({ children: text }: { children: string }) {
  const out: React.ReactNode[] = [];
  let end = 0;
  for (const match of text.matchAll(MARKS)) {
    const [whole, bold, emphasis, code] = match;
    out.push(text.slice(end, match.index));
    end = match.index + whole.length;
    out.push(bold ? <strong key={end}>{bold}</strong> : emphasis ? <em key={end}>{emphasis}</em> : <code key={end}>{code}</code>);
  }
  return <>{out}{text.slice(end)}</>;
}

const TEXT_STYLES = {
  paragraph: 'text-lg leading-relaxed',
  heading: 'font-display text-3xl font-semibold leading-tight',
  subheading: 'font-display text-2xl font-semibold leading-tight',
  highlight: 'rounded-xl bg-accent/15 p-5 text-xl font-medium',
  quote: 'pl-6 font-display text-2xl leading-snug before:absolute before:left-0 before:content-["“"] relative',
};

export const PictureDisc = ({ name, className = 'h-40 w-40 sm:h-52 sm:w-52' }: { name: PictureName; className?: string }) => (
  <span className={`grid shrink-0 place-items-center rounded-full bg-[#fbe3bd] ${className}`}><Picture name={name} className="h-[68%] w-[68%]" /></span>
);

export function LessonImage({ image }: { image: ImageData }) {
  return (
    // Sources are data URIs or arbitrary hosts, neither of which the optimizer can serve.
    <Image src={image.src} alt={image.alt} width={600} height={400} unoptimized loading="lazy" className="mx-auto h-auto max-h-[420px] w-auto max-w-full rounded-xl" />
  );
}

const NOTE_LABELS = { info: 'Note', tip: 'Tip', warning: 'Watch out', 'fun-fact': 'Did you know', remember: 'Remember', 'try-it': 'Try it' } as const;

export function Note({ kind, title, children }: { kind: keyof typeof NOTE_LABELS; title?: string; children: React.ReactNode }) {
  return (
    <aside className={`rounded-xl p-5 ${kind === 'warning' ? 'bg-bad-soft' : 'bg-accent/15'}`}>
      <p className="font-display text-lg font-semibold">{title || NOTE_LABELS[kind]}</p>
      <div className="mt-1">{children}</div>
    </aside>
  );
}

export function Block({ block }: { block: ContentBlock }) {
  switch (block.type) {
    case 'text':
      return <Markdown className={TEXT_STYLES[block.style || 'paragraph']}>{block.content}</Markdown>;

    case 'visual':
      return (
        <figure>
          {block.svg ? (
            <Drawing svg={block.svg} description={block.description} />
          ) : block.image ? (
            <LessonImage image={block.image} />
          ) : (
            <p className="rounded-xl bg-paper p-6">{block.description}</p>
          )}
          {block.caption && <figcaption className="mt-3 text-center text-sm text-muted">{block.caption}</figcaption>}
        </figure>
      );

    case 'question':
      // Questions with options become stops of their own; this one is only to think about.
      return (
        <div className="space-y-3 rounded-xl border-2 border-line p-5 sm:p-6">
          <h3 className="text-xl"><Inline>{block.question}</Inline></h3>
          {block.explanation && (
            <details>
              <summary className="min-h-[44px] cursor-pointer font-semibold">Show answer</summary>
              <p><Inline>{block.explanation}</Inline></p>
            </details>
          )}
        </div>
      );

    case 'example':
      return (
        <div className="space-y-3 rounded-xl bg-paper p-5 sm:p-6">
          <h3 className="text-xl">{block.title || 'Example'}</h3>
          <Markdown>{block.content}</Markdown>
          {block.highlight && <p className="font-semibold"><Inline>{block.highlight}</Inline></p>}
        </div>
      );

    case 'activity':
      return (
        <div className="overflow-hidden rounded-xl border-2 border-line">
          <div className="airmail h-2" />
          <div className="space-y-4 p-5 sm:p-6">
            <h3 className="text-xl">Activity</h3>
            <Markdown>{block.instruction}</Markdown>
            {!!block.materials?.length && <p><strong>You need:</strong> {block.materials.join(', ')}</p>}
            {!!block.steps?.length && (
              <ol className="space-y-3">
                {block.steps.map((step, i) => (
                  <li key={i} className="flex gap-4">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md bg-accent font-display font-semibold text-[#1f2b4d]">{i + 1}</span>
                    <span className="min-w-0 pt-0.5"><Inline>{step}</Inline></span>
                  </li>
                ))}
              </ol>
            )}
            {block.tip && <p className="text-muted">Tip: <Inline>{block.tip}</Inline></p>}
          </div>
        </div>
      );

    case 'takeaway':
      return (
        <div className="space-y-3">
          <h3 className="text-xl">What to remember</h3>
          <ul className="space-y-2">
            {block.points.map((point, i) => (
              <li key={i} className="flex gap-3"><Check className="mt-1 h-5 w-5 shrink-0 text-good" /><span className="min-w-0"><Inline>{point}</Inline></span></li>
            ))}
          </ul>
        </div>
      );

    case 'story':
      return (
        <div className="space-y-4 rounded-xl bg-paper p-5 sm:p-6">
          {block.character && <h3 className="text-xl">{block.character}</h3>}
          <p className="max-w-[65ch] whitespace-pre-line text-lg leading-relaxed"><Inline>{block.narrative}</Inline></p>
          {block.image && <LessonImage image={block.image} />}
        </div>
      );

    case 'diagram':
      return <DiagramFigure diagram={block.diagram} caption={block.caption} />;

    case 'picture':
      return block.picture ? (
        <figure className="flex flex-col items-center">
          <PictureDisc name={block.picture} />
          {block.caption && <figcaption className="mt-3 text-center text-sm text-muted">{block.caption}</figcaption>}
        </figure>
      ) : null;

    case 'callout':
      return <Note kind={block.variant} title={block.title}><Inline>{block.content}</Inline></Note>;

    default:
      return null;
  }
}
