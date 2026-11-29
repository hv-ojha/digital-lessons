'use client';

import { createClient } from '@/lib/supabase/client';
import { Lesson } from '@/types/lesson';

/** Adds or replaces lessons by id, newest first. */
export function mergeLessons(current: Lesson[], incoming: Lesson[]): Lesson[] {
  const byId = new Map([...current, ...incoming].map((lesson) => [lesson.id, lesson]));
  return [...byId.values()].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** Live changes to the collection. Returns the unsubscribe function. */
export function subscribeToLessons(onSave: (lesson: Lesson) => void, onDelete: (id: string) => void) {
  const supabase = createClient();
  const channel = supabase
    .channel('lessons-changes')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'lessons' }, (change) => {
      if (change.eventType === 'DELETE') onDelete((change.old as Lesson).id);
      // The collection never shows content, so do not keep it in memory.
      else onSave({ ...(change.new as Lesson), content: undefined });
    })
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}
