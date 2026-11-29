'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import type { LessonFormat } from '@/lib/ai/prompts-creative';
import { REFUSED_TEXT } from '@/lib/lesson-status';
import { Postmark, Stamp, STAMPS } from './stamp';

const MIN = 5;
const MAX = 500;

type Format = LessonFormat | 'ai-decide';

/** Exactly what the generator can make; older lessons still use the other stamps. */
const EXAMPLES: Record<Format, string[]> = {
  'ai-decide': ['How photosynthesis works', 'Solving quadratic equations step by step'],
  quiz: ['Ten questions on the solar system', 'States and capitals of India'],
  flashcard: ['Hindi words for the market', 'Parts of a plant cell'],
  math: ['Long division with remainders', 'Area and perimeter of rectangles'],
  flexible: ['Why the monsoon reaches Kerala first', 'How a steam engine moves'],
};

export function PostcardForm({ onPosted }: { onPosted: () => void }) {
  const [type, setType] = useState<Format>('ai-decide');
  const [outline, setOutline] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'posting' | 'posted'>('idle');
  const posting = status === 'posting';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (posting) return;
    if (outline.trim().length < MIN) {
      setError(`Write at least ${MIN} characters so Spark knows the topic.`);
      return;
    }
    setError(null);
    setStatus('posting');
    try {
      const response = await fetch('/api/lessons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ outline, lessonType: type === 'ai-decide' ? null : type }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(body.error || 'The lesson could not be posted. Try again.');
      }
      if (body.status === 'refused') throw new Error(REFUSED_TEXT);
      // Local mode answers 201 even when generation failed.
      if (body.status === 'failed') throw new Error('The lesson could not be written. Try again, or change the topic.');
      setOutline('');
      setStatus('posted');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The lesson could not be posted. Try again.');
      setStatus('idle');
    } finally {
      // The row exists even when generation failed, so refresh either way.
      onPosted();
    }
  };

  return (
    <form onSubmit={handleSubmit} className="overflow-hidden rounded-3xl bg-[#fffdf7] text-[#1f2b4d] shadow-letter" noValidate>
      <div className="airmail h-3" />
      <div className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-[1fr_10rem] sm:p-8 lg:grid-cols-[1fr_12rem]">
        <div className="flex flex-col">
          <label htmlFor="outline" className="font-display text-xl font-semibold">What should the lesson be about?</label>
          <textarea
            id="outline"
            value={outline}
            onChange={(e) => { setOutline(e.target.value); setStatus('idle'); setError(null); }}
            disabled={posting}
            maxLength={MAX}
            rows={4}
            aria-invalid={!!error}
            aria-describedby="outline-help"
            placeholder={`${EXAMPLES[type][0]}…`}
            className="mt-2 w-full flex-1 resize-none bg-transparent px-1 text-lg leading-10 outline-offset-4 placeholder:text-[#6b7489]"
            style={{ backgroundImage: 'repeating-linear-gradient(#0000 0 39px, #c9ccd6 39px 40px)', backgroundAttachment: 'local' }}
          />
          <div id="outline-help" className="mt-2 flex min-h-[1.5rem] justify-between gap-4 text-sm" aria-live="polite">
            <span className={error ? 'font-semibold text-[#b02a22]' : 'text-[#545e7a]'}>
              {error ?? (posting ? 'Writing your lesson. This can take a minute.' : status === 'posted' ? 'Posted. Your lesson is in the collection below.' : '')}
            </span>
            {outline.length > MAX - 100 && <span className="shrink-0 tabular-nums text-[#545e7a]">{outline.length}/{MAX}</span>}
          </div>
        </div>

        <div className="relative hidden sm:block">
          <Stamp type={type} className="rotate-2" />
          {status !== 'idle' && (
            <div className="postmark-land absolute -left-24 top-1/3 w-[130%]">
              <Postmark top="SPARK POST" centre={posting ? '…' : 'SENT'} className="w-full" />
            </div>
          )}
        </div>

        <fieldset className="col-span-full" disabled={posting}>
          <legend className="font-semibold">Choose a stamp</legend>
          <div className="mt-3 grid max-w-[26rem] grid-cols-5 gap-2 sm:gap-3">
            {(Object.keys(EXAMPLES) as Format[]).map((id) => (
              <label key={id} className="group cursor-pointer" title={STAMPS[id].note}>
                <input
                  type="radio"
                  name="stamp"
                  className="peer sr-only"
                  checked={type === id}
                  onChange={() => { setType(id); setStatus('idle'); }}
                  aria-label={`${STAMPS[id].label}: ${STAMPS[id].note}`}
                />
                <div className="rounded-lg p-1.5 ring-2 ring-transparent peer-checked:bg-[#fde3bd] peer-checked:ring-[#f7941d] peer-focus-visible:ring-4 peer-focus-visible:ring-[#1f2b4d]">
                  <Stamp type={id} className="lift [--r:2.5px]" />
                </div>
              </label>
            ))}
          </div>
          <p className="mt-2 text-sm text-[#545e7a]"><strong className="text-[#1f2b4d]">{STAMPS[type].label}.</strong> {STAMPS[type].note}.</p>
        </fieldset>

        <div className="col-span-full flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-[#d6d9e0] pt-5">
          <button type="submit" disabled={posting} className="btn btn-primary w-full sm:w-auto">
            {posting && <Loader2 className="h-5 w-5 animate-spin" />}
            {posting ? 'Posting' : 'Post lesson'}
          </button>
          <div className="flex flex-wrap items-center gap-x-4 text-[15px]">
            <span className="text-[#545e7a]">Try</span>
            {EXAMPLES[type].map((example) => (
              <button
                key={example}
                type="button"
                disabled={posting}
                onClick={() => { setOutline(example); setStatus('idle'); setError(null); }}
                className="min-h-[44px] text-left underline decoration-[#f7941d] decoration-2 underline-offset-4"
              >
                {example}
              </button>
            ))}
          </div>
        </div>
      </div>
    </form>
  );
}
