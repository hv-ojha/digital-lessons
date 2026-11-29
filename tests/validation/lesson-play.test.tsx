// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
import { JsonLessonRenderer } from '@/components/json-lesson-renderer';
import type { AnyLesson } from '@/lib/journey';

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  window.scrollTo = () => {};
});
afterEach(cleanup);

const play = (lesson: AnyLesson) => render(<JsonLessonRenderer id="lesson-1" content={lesson} />);
const click = (name: RegExp) => act(() => { fireEvent.click(screen.getByRole('button', { name })); });
const mark = () => JSON.parse(localStorage.getItem('spark-postmarks') ?? '{}')['lesson-1'];
const quiz = (...correct: number[]): AnyLesson => ({ type: 'quiz', title: 'T', questions: correct.map((correctIndex, i) => ({ question: `Q${i + 1}`, options: ['yes', 'no'], correctIndex })) });

it('counts a correct final answer once, and postmarks the lesson', () => {
  play(quiz(0));
  click(/All aboard/);
  click(/yes/);
  click(/Arrive/);
  expect(screen.getByText(/You got 1 of 1 right first time/)).toBeTruthy();
  expect(mark()).toEqual({ correct: 1, total: 1 });
});

it('delivers a missed question again, but scores the first answer', () => {
  play(quiz(0, 0));
  click(/All aboard/);
  click(/no$/);
  expect(screen.getByText(/delivered again/)).toBeTruthy();
  click(/Continue/);
  click(/yes/);
  click(/Continue/);
  expect(screen.getByText('Second delivery')).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Q1' })).toBeTruthy();
  click(/yes/);
  click(/Arrive/);
  expect(screen.getByText(/You got 1 of 2 right first time/)).toBeTruthy();
  expect(screen.getByText('Take these home with you')).toBeTruthy();
});

it('travelling again starts clean and never lowers the postmark', () => {
  play(quiz(0));
  click(/All aboard/);
  click(/yes/);
  click(/Arrive/);
  click(/Travel again/);
  click(/All aboard/);
  click(/no$/);
  click(/Continue/);
  click(/yes/);
  click(/Arrive/);
  expect(screen.getByText(/You got 0 of 1 right/)).toBeTruthy();
  expect(mark()).toEqual({ correct: 1, total: 1 });
});

it('cannot leave a question unanswered', () => {
  play(quiz(0));
  click(/All aboard/);
  expect((screen.getByRole('button', { name: /Arrive/ }) as HTMLButtonElement).disabled).toBe(true);
});

it('rejects a wrong pair and can still be finished', () => {
  play({ type: 'matching', title: 'T', pairs: [1, 2, 3].map((n) => ({ left: `left${n}`, right: `right${n}` })) });
  click(/Get the string/);
  click(/left1/);
  click(/right2/);
  expect(screen.getByText(/does not go with/)).toBeTruthy();
  for (const n of [1, 2, 3]) {
    click(new RegExp(`left${n}`));
    click(new RegExp(`right${n}`));
  }
  expect(screen.getByText(/2 of them first time/)).toBeTruthy();
  expect(mark()).toEqual({ correct: 2, total: 3 });
});

it('brings an unknown flashcard back until it is known', () => {
  play({ type: 'flashcard', title: 'T', cards: [{ front: 'f1', back: 'b1' }, { front: 'f2', back: 'b2' }] });
  click(/Open the mailbag/);
  click(/^Turn over/);
  click(/^Again/);
  click(/^Turn over/);
  click(/^Knew it/);
  expect(screen.getByText('Second delivery')).toBeTruthy();
  click(/^Turn over/);
  click(/^Knew it/);
  expect(screen.getByText(/You knew 1 of 2 first time/)).toBeTruthy();
});
