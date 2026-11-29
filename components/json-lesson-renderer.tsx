'use client';

import type { AnyLesson } from '@/lib/journey';
import { LessonId, World } from './journey/frame';
import { FlashcardPlayer } from './journey/flashcard-player';
import { JourneyPlayer } from './journey/journey-player';
import { MatchingPlayer } from './journey/matching-player';
import { Notice } from './notice';

// Imported directly, not lazily: a loading gap would break the stamp's flight from the collection.
export function JsonLessonRenderer({ id, content }: { id: string; content: AnyLesson }) {
  return <LessonId.Provider value={id}><World>{play(content)}</World></LessonId.Provider>;
}

function play(content: AnyLesson) {
  switch (content.type) {
    case 'flashcard':
      return <FlashcardPlayer lesson={content} />;
    case 'matching':
      return <MatchingPlayer lesson={content} />;
    case 'quiz':
    case 'math':
    case 'reading':
    case 'interactive':
    case 'flexible':
      return <JourneyPlayer lesson={content} />;
    default:
      return <Notice mood="sad" title="Unknown lesson type" text="Spark cannot show this kind of lesson yet." />;
  }
}
