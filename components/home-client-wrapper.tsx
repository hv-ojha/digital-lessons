'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LessonPage } from '@/types/lesson';
import { mergeLessons, subscribeToLessons } from '@/lib/db/lessons-client';
import { useMarks } from '@/lib/marks';
import { Hero } from './hero';
import { PostcardForm } from './postcard-form';
import { LessonCard } from './lesson-card';
import { Sparky } from './sparky';
import { SearchInput } from './ui/search-input';

export function HomeClientWrapper({ firstPage }: { firstPage: LessonPage }) {
  const router = useRouter();
  const [lessons, setLessons] = useState(firstPage.lessons);
  const [query, setQuery] = useState('');
  const [retrying, setRetrying] = useState<ReadonlySet<string>>(new Set());
  const [cursor, setCursor] = useState(firstPage.nextCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 0 until mounted so server and client markup agree; then ticks so stuck lessons surface.
  const [now, setNow] = useState(0);

  useEffect(() => setLessons((prev) => mergeLessons(prev, firstPage.lessons)), [firstPage]);

  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(
    () =>
      subscribeToLessons(
        (lesson) => setLessons((prev) => mergeLessons(prev, [lesson])),
        (id) => setLessons((prev) => prev.filter((lesson) => lesson.id !== id)),
      ),
    [],
  );

  const fetchPage = useCallback(async (params: Record<string, string>, signal?: AbortSignal): Promise<LessonPage> => {
    const response = await fetch(`/api/lessons?${new URLSearchParams(params)}`, { signal });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || 'The lessons could not be loaded.');
    return body;
  }, []);

  const loadMore = async () => {
    if (!cursor) return;
    setLoading(true);
    setError(null);
    try {
      const page = await fetchPage({ before: cursor });
      setLessons((prev) => mergeLessons(prev, page.lessons));
      setCursor(page.nextCursor);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  // While older lessons are still on the server, searching has to ask there too.
  const marks = useMarks();
  const postmarked = lessons.filter((lesson) => marks[lesson.id]).length;
  const search = query.trim();
  const searchServer = !!search && !!cursor;
  useEffect(() => {
    if (!searchServer) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      setError(null);
      try {
        const page = await fetchPage({ q: search }, abort.signal);
        setLessons((prev) => mergeLessons(prev, page.lessons));
      } catch (err) {
        if (!abort.signal.aborted) setError((err as Error).message);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [search, searchServer, fetchPage]);

  const refresh = useCallback(() => router.refresh(), [router]);

  const handleRetry = useCallback(async (id: string) => {
    setError(null);
    setRetrying((prev) => new Set(prev).add(id));
    try {
      const response = await fetch(`/api/lessons/${id}/retry`, { method: 'POST' });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || 'The lesson could not be retried.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'The lesson could not be retried.');
    } finally {
      setRetrying((prev) => new Set([...prev].filter((x) => x !== id)));
      router.refresh();
    }
  }, [router]);

  const shown = useMemo(() => {
    const q = search.toLowerCase();
    return q ? lessons.filter((l) => [l.title, l.outline, l.lesson_type].some((s) => s?.toLowerCase().includes(q))) : lessons;
  }, [lessons, search]);

  return (
    <>
      <main id="main-content">
        <Hero>
          <PostcardForm onPosted={refresh} />
        </Hero>

        <section className="wrap py-14 lg:py-20">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h2 className="text-5xl sm:text-6xl">Your collection</h2>
              <p className="mt-1 text-muted" aria-live="polite">
                {search ? `${shown.length} found` : `${lessons.length}${cursor ? '+' : ''} ${lessons.length === 1 ? 'lesson' : 'lessons'}${postmarked ? `, ${postmarked} postmarked` : ''}`}
              </p>
            </div>
            {lessons.length > 0 && <SearchInput value={query} onChange={setQuery} />}
          </div>

          {error && <p role="alert" className="mt-6 rounded-lg bg-bad-soft p-4 font-semibold text-bad">{error}</p>}

          {shown.length > 0 ? (
            <div className="mt-10 grid grid-cols-2 gap-x-5 gap-y-10 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-8">
              {shown.map((lesson) => (
                <LessonCard key={lesson.id} lesson={lesson} mark={marks[lesson.id]} now={now} isRetrying={retrying.has(lesson.id)} onRetry={handleRetry} />
              ))}
            </div>
          ) : (
            <div className="mt-10 flex flex-wrap items-center gap-8 rounded-2xl border-2 border-dashed border-line p-8 sm:p-12">
              <Sparky mood="thinking" className="h-32" />
              <div className="min-w-0 flex-1 basis-64">
                <h3 className="text-2xl">{search ? <>Nothing matches “{search}”</> : 'No stamps here yet'}</h3>
                <p className="mt-2 text-muted">
                  {search ? 'Try a shorter word, or the topic you first wrote.' : 'Post your first lesson above and it will arrive here as a stamp.'}
                </p>
              </div>
            </div>
          )}

          {cursor && !search && (
            <button type="button" onClick={loadMore} disabled={loading} className="btn btn-quiet mx-auto mt-12 flex">
              {loading ? 'Loading' : 'Show older lessons'}
            </button>
          )}
        </section>
      </main>
    </>
  );
}
