'use client';

import { useSyncExternalStore } from 'react';

/** A finished lesson's postmark: best first-try score, or no score when nothing was marked. */
export interface Mark { correct?: number; total?: number }

// shortcut: postmarks live in this browser only. Move them to the database when there are accounts.
const KEY = 'spark-postmarks';
const EMPTY: Record<string, Mark> = {};
const listeners = new Set<() => void>();
let cache: { raw: string | null; marks: Record<string, Mark> } = { raw: null, marks: EMPTY };

function read(): Record<string, Mark> {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw !== cache.raw) {
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      cache = { raw, marks: parsed && typeof parsed === 'object' ? (parsed as Record<string, Mark>) : EMPTY };
    }
    return cache.marks;
  } catch {
    // Storage blocked or damaged: the collection still works, only unmarked.
    return cache.marks;
  }
}

const better = (next: Mark, old?: Mark) => !old || (next.correct ?? 0) / (next.total || 1) >= (old.correct ?? 0) / (old.total || 1);

export function saveMark(id: string, mark: Mark) {
  const marks = read();
  if (!better(mark, marks[id])) return;
  const next = { ...marks, [id]: mark };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    cache = { raw: cache.raw, marks: next };
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
}

export const useMarks = () => useSyncExternalStore(subscribe, read, () => EMPTY);
