interface RouteBarProps {
  done: number;
  total: number;
  children: React.ReactNode;
}

/** Always in reach: how far along we are, and what to do next. */
export function RouteBar({ done, total, children }: RouteBarProps) {
  return (
    <div className="sticky bottom-0 z-10 mt-auto border-t border-line bg-surface/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <div className="wrap flex max-w-[920px] items-center gap-2 py-3 max-sm:px-4 max-sm:[&_.btn]:px-3.5 sm:gap-4">
        <div className="relative h-11 min-w-[4.5rem] flex-1" role="progressbar" aria-label="Stops visited" aria-valuenow={done} aria-valuemin={0} aria-valuemax={total}>
          <div className="absolute inset-x-1 top-1/2 h-1 -translate-y-1/2 rounded bg-line" />
          <div className="absolute inset-x-1 top-1/2 h-1 origin-left -translate-y-1/2 rounded bg-accent transition-transform duration-700 [transition-timing-function:var(--ease-out)] motion-reduce:transition-none" style={{ transform: `translateY(-50%) scaleX(${total ? done / total : 0})` }} />
          {total <= 24 && Array.from({ length: total }, (_, i) => (
            <span key={i} className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${total > 5 ? 'max-sm:hidden' : ''} ${i < done ? 'border-accent bg-accent' : 'border-line bg-surface'}`} style={{ left: `${((i + 1) / total) * 96 + 1}%` }} />
          ))}
          <span className="absolute -bottom-1 left-1 whitespace-nowrap text-xs tabular-nums text-muted">Stop {done} of {total}</span>
        </div>
        {children}
      </div>
    </div>
  );
}
