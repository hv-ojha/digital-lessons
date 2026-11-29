'use client';

import { createContext, useContext, useEffect, useState, ViewTransition } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { langOf } from '@/lib/lang';
import { pressRun, Stamp, type StampType } from '../stamp';
import { HomeLink } from './home-link';
import { Landscape } from './landscape';

/** The lesson being played, set once by the page. */
export const LessonId = createContext('');

interface WorldState {
  travelled: number;
  /** On the platform the land lies at the foot of the screen; once under way it is at the top. */
  platform: boolean;
}

const START: WorldState = { travelled: 0, platform: true };
const SetWorld = createContext<(state: WorldState) => void>(() => {});

/** Holds the landscape above every screen of a lesson, so it travels between them instead of being redrawn. */
export function World({ children }: { children: React.ReactNode }) {
  const [{ travelled, platform }, setWorld] = useState(START);
  const [arrivedAt, setArrivedAt] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setArrivedAt(travelled), 1400);
    return () => clearTimeout(timer);
  }, [travelled]);

  return (
    <div className="world" data-platform={platform}>
      <div className="world-dawn" />
      <div className="world-scene"><Landscape progress={travelled} travelling={arrivedAt !== travelled} /></div>
      <SetWorld.Provider value={setWorld}>{children}</SetWorld.Provider>
    </div>
  );
}

function useWorld(travelled: number, platform: boolean) {
  const setWorld = useContext(SetWorld);
  useEffect(() => setWorld({ travelled, platform }), [setWorld, travelled, platform]);
}

const BackPill = () => (
  <HomeLink className="pill shrink-0 px-4" aria-label="All lessons">
    <ArrowLeft className="h-5 w-5" /> <span className="hidden sm:inline">All lessons</span>
  </HomeLink>
);

interface JourneyFrameProps {
  title: string;
  /** Distance travelled, 0 to 1. */
  travelled: number;
  /** Text on the station board. */
  board: string;
  children: React.ReactNode;
}

/** A stop: the scene above, with its station board, and a letter below. */
export function JourneyFrame({ title, travelled, board, children }: JourneyFrameProps) {
  useWorld(travelled, false);
  return (
    <div className="relative flex min-h-[100svh] flex-col">
      <div className="flex h-[var(--scene)] shrink-0 flex-col justify-between">
        <div className="wrap flex items-center gap-3 pt-4">
          <BackPill />
          <h1 lang={langOf(title)} title={title} className="pill min-w-0 px-4 font-display text-base tracking-normal"><span className="truncate">{title}</span></h1>
        </div>
        <div className="wrap max-w-[920px]">
          <div key={board} lang={langOf(board)} className="board"><span className="line-clamp-2">{board}</span></div>
        </div>
      </div>
      {children}
    </div>
  );
}

interface PlatformProps {
  type: StampType;
  title: string;
  description?: string;
  facts: string[];
  action: string;
  onStart: () => void;
}

/** Where every lesson begins. */
export function Platform({ type, title, description, facts, action, onStart }: PlatformProps) {
  const id = useContext(LessonId);
  useWorld(0, true);
  return (
    <main id="main-content" className="relative min-h-[100svh] pb-[calc(var(--scene)*0.86)] text-[#1f2b4d]">
      <div className="wrap pt-4"><BackPill /></div>
      <div className="wrap flex flex-col gap-x-12 gap-y-8 pt-6 sm:pt-[5svh] md:flex-row md:items-center">
        <div className="min-w-0 max-w-4xl flex-1">
          <h1 lang={langOf(title)} className={`platform-title rise ${title.length > 60 ? 'text-3xl sm:text-5xl' : 'text-[2.6rem] sm:text-7xl'}`}>{title}</h1>
          {description && <p lang={langOf(description)} className="rise mt-4 line-clamp-3 max-w-xl text-lg [--delay:60ms]">{description}</p>}
          <div className="rise mt-7 flex flex-wrap items-center gap-x-5 gap-y-3 [--delay:110ms]">
            <button type="button" onClick={onStart} className="btn min-h-[56px] bg-[#1f2b4d] px-7 text-lg text-white">{action} <ArrowRight className="h-5 w-5" /></button>
            <p className="font-semibold">{facts.join(', ')}</p>
          </div>
        </div>
        <div className="platform-stamp w-28 shrink-0 rotate-3 md:w-44 lg:w-56">
          <ViewTransition name={`stamp-${id}`} share="morph" default="none">
            <div><Stamp type={type} run={pressRun(id)} /></div>
          </ViewTransition>
        </div>
      </div>
    </main>
  );
}
