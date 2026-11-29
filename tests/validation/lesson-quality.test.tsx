// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';

const h = vi.hoisted(() => ({ ask: vi.fn() }));
vi.mock('@/lib/ai/unified-call', () => ({ callAI: h.ask, AICallError: class extends Error {} }));

import { generateLessonJson } from '@/lib/ai/generator-json';
import { dropBadVisuals, findProblems, polish, solve } from '@/lib/ai/lesson-quality';
import { getSystemPrompt } from '@/lib/ai/prompts-creative';
import { Block, Inline } from '@/components/journey/blocks';
import { DiagramFigure } from '@/components/journey/diagram';
import { Picture } from '@/components/picture';
import { spokenText, toStops, type JourneyLesson } from '@/lib/journey';
import { describeDiagram, DiagramSchema, PICTURES, type Diagram } from '@/types/diagram';
import { validateFlexibleLesson, type ContentBlock, type LessonContentV2 } from '@/types/lesson-content-v2';

const q = (over = {}) => ({ type: 'question' as const, question: 'Why?', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'Because.', ...over });
const section = (...blocks: object[]) => ({ heading: 'Stop', blocks: [{ type: 'text', content: 'Some words.' }, { type: 'picture', picture: 'sun' }, ...blocks] });
const bare = (...blocks: object[]) => ({ heading: 'Stop', blocks: [{ type: 'text', content: 'Some words.' }, ...blocks] });
const flexible = (...sections: object[]) => ({ type: 'flexible', title: 'T', format: 'mixed', sections }) as LessonContentV2;
const good = () => flexible(section(q()), section(q()), section(q()));
const quiz = (...questions: object[]) => ({ type: 'quiz', title: 'T', questions: questions.map((over) => ({ question: 'Q', options: ['a', 'b', 'c', 'd'], correctIndex: 1, explanation: 'E', ...over })) }) as LessonContentV2;
const math = (question: string, answer: number | string, answerOptions: (number | string)[] = [1, 2, 3, 4]) => ({ type: 'math', title: 'T', problems: [{ question, answer, answerOptions, explanation: 'E' }] }) as LessonContentV2;

afterEach(cleanup);

describe('what is wrong with a lesson', () => {
  it('accepts a good one', () => expect(findProblems(good())).toEqual([]));
  it('allows one section without a picture', () => expect(findProblems(flexible(bare(q()), section(q()), section(q())))).toEqual([]));
  it('counts a diagram as something to look at', () => {
    const steps = { type: 'diagram', diagram: { kind: 'steps', steps: [{ label: 'a' }, { label: 'b' }] } };
    expect(findProblems(flexible(bare(steps, q()), bare(steps, q()), bare(q())))).toEqual([]);
  });
  it.each([
    ['no explanation', flexible(section(q({ explanation: ' ' })), section(q()), section(q()))],
    ['a key out of range', flexible(section(q({ correctIndex: 4 })), section(q()), section(q()))],
    ['no key', flexible(section(q({ correctIndex: undefined })), section(q()), section(q()))],
    ['repeated options', flexible(section(q({ options: ['a', 'b', 'a ', 'd'] })), section(q()), section(q()))],
    ['a section without a question', flexible(section(), section(q()), section(q()))],
    ['an open question only', flexible(section(q({ options: undefined })), section(q()), section(q()))],
    ['too much reading', flexible({ heading: 'H', blocks: [{ type: 'text', content: 'word '.repeat(121) }, q()] }, section(q()), section(q()))],
    ['a heading too long for the board', flexible({ heading: 'x'.repeat(35), blocks: [q()] }, section(q()), section(q()))],
    ['too few sections', flexible(section(q()), section(q()))],
    ['two sections with nothing to look at', flexible(bare(q()), bare(q()), section(q()))],
    ['pictures Spark does not have', flexible(bare({ type: 'picture', picture: undefined }, q()), bare(q()), section(q()))],
    ['talk of trains', flexible({ heading: 'Station 1: Rain', blocks: [q()] }, section(q()), section(q()))],
    ['letters in an explanation', flexible(section(q({ explanation: 'Option B is right.' })), section(q()), section(q()))],
    ['a fraction answered by a whole number', math('What fraction of the roti is left?', 4)],
    ['a wrong sum', math('2 + 2', 3)],
    ['an answer that is not offered', math('2 + 2', 4, [1, 2, 3, 5])],
  ])('notices %s', (_, lesson) => expect(findProblems(lesson)).toHaveLength(1));
});

it.each([['What fraction is shaded?', '3/4', ['1/4', '3/4', '1/2']], ['Write 0.5 as a fraction', '1/2', ['1/2', '1/4', '2/5']], ['What fraction name is this?', 'half', ['half', 'third', 'quarter']], ['How many quarters make one whole?', 4, [1, 2, 4]]])('accepts %j answered by %j', (question, answer, options) => {
  expect(findProblems(math(question as string, answer as string, options as string[]))).toEqual([]);
});

describe('sums', () => {
  it.each([['24 ÷ 6', 4], ['What is 7 × 8?', 56], ['10 - 4 = ?', 6], ['1.5 + 2', 3.5], ['9/3', 3], ['5 ÷ 0', undefined], ['1/2 + 1/4', undefined], ['How many legs do 3 cows have?', undefined], ['2 + 3 × 4', undefined]])('%s', (sum, result) => expect(solve(sum)).toBe(result));
  it('allows a rounded answer', () => expect(findProblems(math('10 ÷ 3', 3.33, [3.33, 3, 4]))).toEqual([]));
});

describe('polishing', () => {
  it('keeps the right answer right, wherever it lands', () => {
    for (let n = 0; n < 200; n++) {
      const lesson = polish(quiz({ options: ['w1', 'RIGHT', 'w2', 'w3'] })) as Extract<LessonContentV2, { type: 'quiz' }>;
      expect(lesson.questions[0].options[lesson.questions[0].correctIndex]).toBe('RIGHT');
      expect([...lesson.questions[0].options].sort()).toEqual(['RIGHT', 'w1', 'w2', 'w3']);
    }
  });
  it('favours no position', () => {
    const seen = [0, 0, 0, 0];
    for (let n = 0; n < 4000; n++) seen[(polish(quiz({})) as Extract<LessonContentV2, { type: 'quiz' }>).questions[0].correctIndex]++;
    for (const count of seen) expect(count).toBeGreaterThan(850);
  });
  it('leaves "all of the above" where it is', () => {
    const options = ['a', 'b', 'c', 'All of the above'];
    expect((polish(quiz({ options, correctIndex: 3 }), () => 0) as Extract<LessonContentV2, { type: 'quiz' }>).questions[0]).toMatchObject({ options, correctIndex: 3 });
  });
  it('drops questions it cannot trust, and the lesson if nothing is left', () => {
    expect((polish(quiz({ correctIndex: 9 }, {})) as Extract<LessonContentV2, { type: 'quiz' }>).questions).toHaveLength(1);
    expect(polish(quiz({ correctIndex: 9 }))).toBeUndefined();
    expect(polish(math('2 + 2', 5, [4, 5]))).toBeUndefined();
    expect((polish(flexible(bare(q({ correctIndex: 9 })))) as Extract<LessonContentV2, { type: 'flexible' }>).sections[0].blocks).toHaveLength(1);
  });
  it('drops a picture it does not have', () => {
    const { data } = validateFlexibleLesson(flexible(bare({ type: 'picture', picture: 'dragon' }, { type: 'picture', picture: 'sun' }, q())));
    const { blocks } = (polish(data!) as Extract<LessonContentV2, { type: 'flexible' }>).sections[0];
    expect(blocks.map((b) => b.type)).toEqual(['text', 'picture', 'question']);
  });
});

describe('visuals', () => {
  it('removes freehand drawings and broken diagrams, and nothing else', () => {
    const bad = { type: 'diagram', diagram: { kind: 'cycle', steps: [] } };
    const fine = { type: 'diagram', diagram: { kind: 'fraction', fractions: [{ shaded: 1, parts: 2 }] } };
    const out = dropBadVisuals(flexible(bare({ type: 'visual', svg: '<svg/>', description: 'd' }, bad, fine, q()))) as { sections: { blocks: { type: string }[] }[] };
    expect(out.sections[0].blocks.map((b) => b.type)).toEqual(['text', 'diagram', 'question']);
  });
  it.each([null, 1, 'x', [], {}, { sections: 1 }, { sections: [null, { blocks: null }, { blocks: [null, 1] }] }])('survives %j', (junk) => expect(() => dropBadVisuals(junk)).not.toThrow());

  const diagrams: Diagram[] = [
    { kind: 'cycle', steps: [{ label: 'One', picture: 'sun' }, { label: 'Two' }, { label: 'Three' }] },
    { kind: 'steps', steps: [{ label: 'One' }, { label: 'Two' }] },
    { kind: 'compare', left: { label: 'One', points: ['p'] }, right: { label: 'Two', points: ['q'] } },
    { kind: 'parts', whole: { label: 'One' }, parts: [{ label: 'Two', note: 'n' }, { label: 'Three' }] },
    { kind: 'timeline', events: [{ when: '1857', label: 'One' }, { when: '1947', label: 'Two' }] },
    { kind: 'numberline', from: 0, to: 1, step: 0.1, marks: [{ at: 0.3 }, { at: 0.5, label: 'half' }] },
    { kind: 'graph', unit: 'kg', bars: [{ label: 'One', value: 0 }, { label: 'Two', value: 5 }] },
    { kind: 'fraction', fractions: [{ shaded: 3, parts: 4 }, { shaded: 1, parts: 1 }] },
  ];
  it.each(diagrams.map((d) => [d.kind, d] as const))('%s is valid, drawn, and said in words', (_, diagram) => {
    expect(DiagramSchema.safeParse(diagram).success).toBe(true);
    const { container } = render(<DiagramFigure diagram={diagram} />);
    expect(container.innerHTML).not.toMatch(/NaN|undefined|Infinity/);
    expect(container.querySelector('[role=img]')!.getAttribute('aria-label')).toBe(describeDiagram(diagram));
    const stops = toStops(flexible(bare({ type: 'diagram', diagram })) as JourneyLesson);
    expect(spokenText(stops[0])).toContain(describeDiagram(diagram));
  });
  it.each([
    { kind: 'numberline', from: 5, to: 5, step: 1, marks: [{ at: 5 }] },
    { kind: 'numberline', from: 0, to: 100, step: 1, marks: [{ at: 5 }] },
    { kind: 'numberline', from: 0, to: 5, step: 1, marks: [{ at: 6 }] },
    { kind: 'numberline', from: 0, to: 5, step: 0, marks: [{ at: 1 }] },
    { kind: 'fraction', fractions: [{ shaded: 5, parts: 4 }] },
    { kind: 'graph', bars: [{ label: 'a', value: 0 }, { label: 'b', value: 0 }] },
    { kind: 'graph', bars: [{ label: 'a', value: -1 }, { label: 'b', value: 1 }] },
    { kind: 'cycle', steps: [{ label: 'a' }, { label: 'b' }] },
  ])('refuses %j', (diagram) => expect(DiagramSchema.safeParse(diagram).success).toBe(false));

  it('shades exactly the right share of a fraction', () => {
    const { container } = render(<DiagramFigure diagram={{ kind: 'fraction', fractions: [{ shaded: 3, parts: 8 }] }} />);
    expect(container.querySelectorAll('svg path')).toHaveLength(8);
    expect(container.querySelectorAll('svg path[fill="#f7941d"]')).toHaveLength(3);
  });
  it('places marks exactly on a number line', () => {
    const { container } = render(<DiagramFigure diagram={{ kind: 'numberline', from: -10, to: 10, step: 1, marks: [{ at: 5, label: 'M' }] }} />);
    expect([...container.querySelectorAll('span')].find((s) => s.style.left && s.textContent === 'M')!.style.left).toBe('75%');
  });
  it.each(PICTURES)('has drawn %s', (name) => expect(render(<Picture name={name} />).container.querySelector('svg')!.childElementCount).toBeGreaterThan(0));
  it('offers the AI every picture, and no freehand drawing', () => {
    for (const name of PICTURES) expect(getSystemPrompt()).toContain(name);
    expect(getSystemPrompt()).not.toContain('"svg"');
  });
  it('writes for the age that is set', () => {
    vi.stubEnv('LESSON_AGES', '13 to 15');
    expect(getSystemPrompt()).toContain('aged 13 to 15');
    vi.unstubAllEnvs();
    expect(getSystemPrompt()).toContain('aged 8 to 12');
  });
});

it('shows bold text as bold everywhere, never as asterisks', () => {
  const blocks = [
    { type: 'callout', variant: 'tip', content: 'a **b** c' }, { type: 'takeaway', points: ['a **b** c'] }, { type: 'story', narrative: 'a **b** c' },
    { type: 'example', content: 'a **b** c', highlight: 'a **b** c' }, { type: 'activity', instruction: 'a **b** c', steps: ['a **b** c'], tip: 'a **b** c' },
    { type: 'question', question: 'a **b** c', explanation: 'a **b** c' },
  ] as ContentBlock[];
  const { container } = render(<>{blocks.map((block, i) => <Block key={i} block={block} />)}</>);
  expect(container.textContent).not.toContain('*');
  expect(container.querySelectorAll('strong')).toHaveLength(10);
});
it.each(['- 5', '+ 3', '> 5', '# 7', '1. Mars', '2024. A year', '3 * 4 * 5', '2*3*4', 'a*b* c', '---', '*', '5_000_2', '<b>x</b>', 'a < b & c', '**', '2 ** 3', ''])('never changes %j', (text) => {
  expect(render(<Inline>{text}</Inline>).container.textContent).toBe(text);
});
it.each([['a **b c** d', 'a b c d', 'strong'], ['the word *photo* means', 'the word photo means', 'em'], ['type `x = 1`', 'type x = 1', 'code'], ['**a** and **b**', 'a and b', 'strong']])('formats %j', (text, shown, tag) => {
  const { container } = render(<Inline>{text}</Inline>);
  expect(container.textContent).toBe(shown);
  expect(container.querySelector(tag)).toBeTruthy();
});

describe('asking the AI', () => {
  const says = (value: unknown) => ({ text: typeof value === 'string' ? value : JSON.stringify(value), truncated: false });
  const contentPrompts = () => h.ask.mock.calls.map(([call]) => call.prompt as string);
  beforeEach(() => {
    h.ask.mockReset();
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('says exactly what to fix', async () => {
    h.ask.mockResolvedValueOnce(says(flexible(section(q({ explanation: '' })), section(q()), section(q())))).mockResolvedValueOnce(says(good()));
    expect(await generateLessonJson('x')).toMatchObject({ success: true });
    expect(contentPrompts()[1]).toContain('no explanation: "Why?"');
  });
  it('never lets a freehand drawing or a senseless diagram through', async () => {
    const visual = { type: 'visual', svg: '<svg/>', description: 'd' };
    const senseless = { type: 'diagram', diagram: { kind: 'fraction', fractions: [{ shaded: 9, parts: 2 }] } };
    h.ask.mockResolvedValueOnce(says(flexible(section(visual, q()), section(senseless, q()), section(q()))));
    const result = await generateLessonJson('x');
    expect(result.success && result.content).not.toMatch(/svg|"diagram"/);
    expect(h.ask).toHaveBeenCalledTimes(1);
  });
  it('keeps the best attempt when none is perfect', async () => {
    const one = flexible(section(q({ explanation: '' })), section(q()), section(q()));
    const two = flexible(section(q({ explanation: '' })), section(), section(q()));
    h.ask.mockResolvedValueOnce(says(two)).mockResolvedValueOnce(says(one)).mockResolvedValueOnce(says(two));
    const result = await generateLessonJson('x');
    expect(result.success && JSON.parse(result.content).sections[1].blocks).toHaveLength(3);
  });
  it('prefers a whole lesson with small flaws to a fragment without them', async () => {
    const fragment = flexible(section(q()));
    const whole = flexible(...Array.from({ length: 5 }, () => section(q({ explanation: '' }))));
    h.ask.mockResolvedValueOnce(says(fragment)).mockResolvedValueOnce(says(whole)).mockResolvedValueOnce(says(fragment));
    const result = await generateLessonJson('x');
    expect(result.success && JSON.parse(result.content).sections).toHaveLength(5);
  });
  it('keeps a flawed lesson if the AI goes away while improving it', async () => {
    h.ask.mockResolvedValueOnce(says(flexible(section(q()), section(q())))).mockRejectedValue(new Error('503'));
    expect(await generateLessonJson('x')).toMatchObject({ success: true });
  });
  it('fails when nothing usable ever came', async () => {
    h.ask.mockResolvedValue(says('not json'));
    expect(await generateLessonJson('x')).toEqual({ success: false, retryable: false });
  });
  it('caches only lessons without problems', async () => {
    h.ask.mockResolvedValueOnce(says(good()));
    await generateLessonJson('x');
    const { isCacheable } = h.ask.mock.calls[0][0];
    expect([isCacheable(JSON.stringify(good())), isCacheable(JSON.stringify(flexible(section(q())))), isCacheable('no')]).toEqual([true, false, false]);
  });
  it.each([['🚀 Blast Off to the Planets!', 'Blast Off to the Planets'], ['"The Water Cycle"', 'The Water Cycle'], ['  ', 'Untitled lesson'], ["India's Rivers", "India's Rivers"], ['भारत की नदियाँ', 'भारत की नदियाँ']])('cleans the title %j', async (raw, title) => {
    h.ask.mockResolvedValueOnce(says({ ...good(), title: raw }));
    const result = await generateLessonJson('x');
    expect(result).toMatchObject({ title });
    expect(result.success && JSON.parse(result.content).title).toBe(title);
    expect(h.ask).toHaveBeenCalledTimes(1);
  });
});
