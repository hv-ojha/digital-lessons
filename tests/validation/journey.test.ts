// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { currentStop, isRedelivery, score, spokenText, startJourney, toStops, travel, type JourneyAction, type JourneyLesson } from '@/lib/journey';
import { saveMark } from '@/lib/marks';

const flexible = (...blocks: object[]) => ({ type: 'flexible', title: 'T', format: 'mixed', sections: [{ heading: 'H', blocks }] }) as JourneyLesson;
const text = { type: 'text', content: 'words' };
const ask = (over = {}) => ({ type: 'question', question: 'Q', options: ['a', 'b'], correctIndex: 0, ...over });
const run = (lesson: JourneyLesson, ...actions: JourneyAction[]) => actions.reduce(travel, startJourney(toStops(lesson)));
const go: JourneyAction = { type: 'go' };
const back: JourneyAction = { type: 'back' };
const answer = (index: number): JourneyAction => ({ type: 'answer', index });

describe('stops', () => {
  it('asks each question right after what it is about', () => {
    expect(toStops(flexible(text, text, ask(), text, ask(), ask())).map((s) => s.kind)).toEqual(['read', 'question', 'read', 'question', 'question']);
  });
  it('loses no block', () => {
    const stops = toStops(flexible(text, ask({ options: undefined }), ask({ options: [] }), ask()));
    expect(stops.map((s) => (s.kind === 'read' ? s.blocks.length : 1))).toEqual([3, 1]);
  });
  it('ends with the summary, if there is one', () => {
    const lesson = { ...flexible(text), conclusion: { summary: 'S', nextSteps: ['N'] } } as JourneyLesson;
    expect(toStops(lesson).at(-1)).toMatchObject({ heading: 'Looking back', blocks: [{ content: 'S' }, { points: ['N'] }] });
    expect(toStops({ ...lesson, conclusion: {} } as JourneyLesson)).toHaveLength(1);
  });
  it('turns a reading into passages, then questions', () => {
    const stops = toStops({ type: 'reading', title: 'T', sections: [{ heading: 'A', content: 'x', image: { src: 'i', alt: 'pic' }, callout: { type: 'info', text: 'c' } }], comprehensionQuestions: [{ question: 'Q', options: ['a', 'b'], correctIndex: 1 }] });
    expect(stops[0]).toMatchObject({ kind: 'read', blocks: [{ type: 'text' }, { type: 'visual' }, { type: 'callout', variant: 'remember' }] });
    expect(stops[1]).toMatchObject({ kind: 'question', question: { correctIndex: 1 } });
  });
  it.each([['0.50', ['0.5', '3'], 0], [42, ['41', '42.0'], 1], ['7 r 5', ['7 r 5 ', 'x'], 0], ['9', ['1', '2'], undefined], ['', [' ', '0'], 0]])('math answer %j among %j is option %j', (a, options, expected) => {
    const [stop] = toStops({ type: 'math', title: 'T', problems: [{ question: 'x', answer: a, answerOptions: options as string[] }] });
    expect(stop.kind === 'question' && stop.question.correctIndex).toBe(expected);
  });
});

describe('travelling', () => {
  it('goes from the platform to the terminus, and no further', () => {
    const end = run(flexible(text, text), go, go, go, go);
    expect(currentStop(end)).toBeUndefined();
    expect(end).toMatchObject({ position: 1, travelled: 1 });
  });
  it('does not pass an unanswered question', () => {
    expect(run(flexible(ask()), go, go).position).toBe(0);
  });
  it('takes only the first answer', () => {
    expect(run(flexible(ask()), go, answer(1), answer(0)).selected).toBe(1);
  });
  it('redelivers a missed question, twice at most', () => {
    let j = run(flexible(ask()), go, answer(1), go);
    expect([j.position, isRedelivery(j), j.answered]).toEqual([1, true, false]);
    j = [answer(1), go, answer(1), go].reduce(travel, j);
    expect(j.route).toEqual([0, 0, 0]);
    expect(currentStop(j)).toBeUndefined();
  });
  it('scores first answers only', () => {
    expect(score(run(flexible(ask(), ask()), go, answer(1), go, answer(0), go, answer(0), go))).toEqual({ total: 2, correct: 1, missed: [0] });
  });
  it('does not score or redeliver a question without a right answer', () => {
    const j = run(flexible(ask({ correctIndex: 9 })), go, answer(1), go);
    expect(j.route).toHaveLength(1);
    expect(score(j).total).toBe(0);
  });
  it('never rolls backwards, even when the route grows or the reader goes back', () => {
    let j = startJourney(toStops(flexible(text, ask(), text, ask())));
    let far = 0;
    for (const action of [go, go, answer(1), back, go, go, go, answer(1), go, answer(1), go, answer(1), go, answer(0), go, answer(0), go]) {
      j = travel(j, action);
      expect(j.travelled).toBeGreaterThanOrEqual(far);
      far = j.travelled;
    }
    expect(far).toBe(1);
  });
  it('going back over a reading keeps the answer already given', () => {
    const j = run(flexible(text, ask()), go, go, answer(1), back, go);
    expect(j).toMatchObject({ position: 1, answered: true, selected: 1 });
    expect(travel(j, answer(0)).route).toEqual(j.route);
  });
  it('does not go back to a question, or off the platform', () => {
    expect(run(flexible(ask(), text), go, answer(0), go, back).position).toBe(1);
    expect(run(flexible(text), go, back).position).toBe(0);
  });
  it('restarts clean', () => {
    expect(run(flexible(ask()), go, answer(1), { type: 'restart' })).toEqual(startJourney(toStops(flexible(ask()))));
  });
  it('reads aloud without markdown', () => {
    expect(toStops(flexible({ type: 'text', content: '**Bold** [link](http://x) `code`' }, ask())).map(spokenText)).toEqual(['H. Bold link code', 'Q. A. a. B. b']);
  });
});

describe('postmarks', () => {
  beforeEach(() => localStorage.clear());
  const stored = () => JSON.parse(localStorage.getItem('spark-postmarks')!);
  it('keeps the best score', () => {
    saveMark('a', { correct: 2, total: 4 });
    saveMark('a', { correct: 1, total: 4 });
    expect(stored().a).toEqual({ correct: 2, total: 4 });
    saveMark('a', { correct: 4, total: 4 });
    expect(stored().a.correct).toBe(4);
  });
  it('survives blocked or damaged storage', () => {
    localStorage.setItem('spark-postmarks', '{broken');
    expect(() => saveMark('a', {})).not.toThrow();
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    expect(() => saveMark('b', {})).not.toThrow();
    blocked.mockRestore();
  });
});
