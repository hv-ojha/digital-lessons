import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fetchAll } from '@/lib/supabase/fetch-all';
import { LESSON_FAILED, REFUSED, REFUSED_TITLE, STALE_AFTER_MS } from '@/lib/lesson-status';
import { log } from '@/lib/observability/logger';
import { Lesson, LessonPage, LessonSchema } from '@/types/lesson';

const PAGE_SIZE = 60;
// Everything a card needs. `content` is large and only the lesson page uses it.
const LIST_COLUMNS = 'id, title, outline, status, created_at, updated_at, lesson_type, error_message';
const UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i;

function check<T>({ data, error }: { data: T; error: { message: string } | null }, action: string) {
  if (error) throw new Error(`Could not ${action}: ${error.message}`);
  return data;
}

export async function createLesson(title: string, outline: string, lessonType?: string | null): Promise<Lesson> {
  const supabase = await createAdminClient();
  const row = { title, outline, status: 'generating', lesson_type: lessonType ?? null };
  return LessonSchema.parse(check(await supabase.from('lessons').insert(row).select().single(), 'create lesson'));
}

export async function getLesson(id: string): Promise<Lesson | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const data = check(await supabase.from('lessons').select(`${LIST_COLUMNS}, content`).eq('id', id).maybeSingle(), 'read lesson');
  return data && LessonSchema.parse(data);
}

/** A page of lessons, newest first. `before` is the nextCursor of the previous page. */
export async function getLessons({ q, before }: { q?: string; before?: string } = {}): Promise<LessonPage> {
  const supabase = await createClient();
  // One extra row tells us whether another page exists.
  let query = supabase.from('lessons').select(LIST_COLUMNS).order('created_at', { ascending: false }).limit(PAGE_SIZE + 1);
  // Other children must not see it.
  query = query.or(`error_message.is.null,error_message.neq.${REFUSED}`);
  if (before) query = query.lt('created_at', before);
  if (q) {
    // First escape LIKE wildcards, then quote the whole value for PostgREST.
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    const quoted = `"${like.replace(/[\\"]/g, '\\$&')}"`;
    query = query.or(['title', 'outline', 'lesson_type'].map((column) => `${column}.ilike.${quoted}`).join(','));
  }

  const rows = check(await query, 'list lessons') ?? [];
  const page = rows.slice(0, PAGE_SIZE);
  const lessons = page.flatMap((row) => {
    const parsed = LessonSchema.safeParse(row);
    if (!parsed.success) log('error', 'lesson_row_invalid', { id: row.id, error: parsed.error.message });
    return parsed.success ? [parsed.data] : [];
  });
  return { lessons, nextCursor: rows.length > PAGE_SIZE ? page[PAGE_SIZE - 1].created_at : null };
}

/** Lessons created, retried or finished since midnight UTC (5:30 am in India), refused ones included: each was sent to the AI. */
export async function countLessonsToday(): Promise<number> {
  const supabase = await createAdminClient();
  const midnight = `${new Date().toISOString().slice(0, 10)}T00:00:00Z`;
  const { count, error } = await supabase.from('lessons').select('id', { count: 'exact', head: true }).gte('updated_at', midnight);
  // A failed HEAD request carries no message, so a missing count is the only sure sign.
  if (error || count === null) throw new Error(`Could not count lessons: ${error?.message}`);
  return count;
}

export async function getPublishedLessons(): Promise<{ id: string; updated_at: string }[]> {
  const supabase = await createClient();
  return fetchAll((from, to) =>
    supabase.from('lessons').select('id, updated_at').eq('status', 'completed').order('id').range(from, to),
  );
}

/** A written lesson has been paid for, so it is kept even if a slower attempt already reported failure. */
export async function completeLesson(id: string, { title, content, lessonType }: { title: string; content: string; lessonType: string }) {
  const supabase = await createAdminClient();
  const changes = { status: 'completed', title, content, lesson_type: lessonType, is_json: true, error_message: null };
  check(await supabase.from('lessons').update(changes).eq('id', id).neq('status', 'completed'), 'save lesson');
}

/** Only while generating, so an old attempt that fails late cannot hide a finished lesson. */
export async function failLesson(id: string, refused = false) {
  const supabase = await createAdminClient();
  const changes = refused ? { status: 'failed', error_message: REFUSED, title: REFUSED_TITLE } : { status: 'failed', error_message: LESSON_FAILED };
  check(await supabase.from('lessons').update(changes).eq('id', id).eq('status', 'generating'), 'mark lesson failed');
}

/** False once the lesson is finished or a retry has taken it over. Claiming changes `updated_at`, which makes it the attempt's number. */
export async function isCurrentAttempt(id: string, attempt: string): Promise<boolean> {
  const supabase = await createAdminClient();
  const data = check(await supabase.from('lessons').select('status, updated_at').eq('id', id).maybeSingle(), 'read attempt');
  return data?.status === 'generating' && data.updated_at === attempt;
}

/** Takes a failed or stale lesson and returns the new attempt. One conditional UPDATE, so of two simultaneous retries only one gets it. */
export async function claimLessonForRetry(id: string): Promise<string | null> {
  const supabase = await createAdminClient();
  const staleBefore = new Date(Date.now() - STALE_AFTER_MS).toISOString();
  const claimed = check(
    await supabase
      .from('lessons')
      .update({ status: 'generating', error_message: null })
      .eq('id', id)
      .or(`status.eq.failed,and(status.eq.generating,updated_at.lt.${staleBefore})`)
      .select('updated_at'),
    'claim lesson',
  );
  return claimed?.length === 1 ? claimed[0].updated_at : null;
}
