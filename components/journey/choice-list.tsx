import { Check, X } from 'lucide-react';
import { Inline } from './blocks';
import { langOf } from '@/lib/lang';

interface ChoiceListProps {
  options: (string | number)[];
  selected?: number | null;
  correctIndex?: number;
  revealed: boolean;
  columns?: boolean;
  onSelect: (index: number) => void;
}

/** Answer buttons. Right and wrong are told by icon and text as well as colour. */
export function ChoiceList({ options, selected, correctIndex, revealed, columns, onSelect }: ChoiceListProps) {
  return (
    <div className={`grid gap-3 ${columns ? 'sm:grid-cols-3' : ''}`}>
      {options.map((option, i) => {
        const right = revealed && i === correctIndex;
        const wrong = revealed && i === selected && correctIndex !== undefined && i !== correctIndex;
        const chosen = i === selected && !right && !wrong;
        return (
          <button
            key={i}
            type="button"
            disabled={revealed}
            aria-pressed={i === selected}
            onClick={() => onSelect(i)}
            className={`btn min-h-[60px] justify-start gap-4 border-2 px-4 py-3 text-left !opacity-100 disabled:cursor-default ${
              right ? 'border-good bg-good-soft text-good'
                : wrong ? 'border-bad bg-bad-soft text-bad'
                  : chosen ? 'border-accent bg-accent/15'
                    : `border-line bg-surface ${revealed ? 'text-muted' : 'hover:border-ink'}`
            }`}
          >
            <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md font-display ${right ? 'bg-good text-surface' : wrong ? 'bg-bad text-surface' : 'bg-paper'}`}>
              {right ? <Check className="h-5 w-5" aria-label="Correct answer" /> : wrong ? <X className="h-5 w-5" aria-label="Your answer, incorrect" /> : String.fromCharCode(65 + i)}
            </span>
            <span lang={langOf(String(option))} className="min-w-0 flex-1 [overflow-wrap:anywhere]"><Inline>{String(option)}</Inline></span>
          </button>
        );
      })}
    </div>
  );
}
