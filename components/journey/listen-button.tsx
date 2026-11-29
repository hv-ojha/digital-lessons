'use client';

import { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { langOf } from '@/lib/lang';

/** Reads a stop aloud with the browser's own voices. Render with a key per stop, so leaving stops it. */
export function ListenButton({ text }: { text: string }) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSupported('speechSynthesis' in window);
    return () => window.speechSynthesis?.cancel();
  }, []);

  if (!supported || !text) return null;

  const toggle = () => {
    window.speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    // Chrome cuts off utterances after about 15 seconds, so speak sentence by sentence.
    const parts = text.match(/[^.!?।]+[.!?।]*/g) ?? [text];
    parts.forEach((part, i) => {
      const utterance = new SpeechSynthesisUtterance(part);
      utterance.lang = langOf(text) ? 'hi-IN' : 'en-IN';
      utterance.rate = 0.95;
      if (i === parts.length - 1) utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    });
    setSpeaking(true);
  };

  const Icon = speaking ? Square : Volume2;
  return (
    <button type="button" onClick={toggle} aria-pressed={speaking} className="btn btn-quiet px-4">
      <Icon className="h-5 w-5" /> <span className="max-sm:sr-only">{speaking ? 'Stop' : 'Listen'}</span>
    </button>
  );
}
