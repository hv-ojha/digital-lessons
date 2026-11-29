import Link from 'next/link';
import { Landscape } from './journey/landscape';
import { SiteHeader } from './site-header';
import { Sparky, type SparkyMood } from './sparky';

interface NoticeProps {
  mood: SparkyMood;
  title: string;
  text: string;
  detail?: string | null;
  /** Extra action, shown before the link home. */
  action?: React.ReactNode;
  home?: boolean;
}

/** Full-page message for anything that is not a lesson: loading, failed, broken, missing. */
export function Notice({ mood, title, text, detail, action, home = true }: NoticeProps) {
  return (
    <div className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#1b2748]">
      <div className="absolute inset-x-0 bottom-0 -z-10 h-[62svh]"><Landscape progress={0.62} time={1} train={false} /></div>
      <SiteHeader />
      <main id="main-content" className="wrap grid flex-1 place-items-center py-12">
        <div className="w-full max-w-xl overflow-hidden rounded-3xl bg-surface shadow-letter">
          <div className="airmail h-3" />
          <div className="p-7 sm:p-10">
            <Sparky mood={mood} className="h-36" />
            <h1 className="mt-6 text-4xl">{title}</h1>
            <p className="mt-3 text-muted">{text}</p>
            {detail && (
              <details className="mt-5 text-sm">
                <summary className="cursor-pointer font-semibold">Technical details</summary>
                <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-paper p-4">{detail}</pre>
              </details>
            )}
            {(action || home) && (
              <div className="mt-7 flex flex-wrap gap-3">
                {action}
                {home && <Link href="/" className={action ? 'btn btn-quiet' : 'btn btn-primary'}>Back to lessons</Link>}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
