import { DiagramSchema } from '@/types/diagram';
import type { ContentBlock, LessonContentV2 } from '@/types/lesson-content-v2';
import { same, validIndex } from '../journey';

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Removes what Spark must not show before the lesson is validated: freehand drawings, and diagrams that
 * make no sense. A missing picture is better than a wrong one, and not worth asking the AI again.
 */
export function dropBadVisuals(lesson: unknown): unknown {
  if (!isRecord(lesson) || !Array.isArray(lesson.sections)) return lesson;
  const keep = (block: unknown) =>
    !isRecord(block) || (block.type !== 'visual' && (block.type !== 'diagram' || DiagramSchema.safeParse(block.diagram).success));
  return {
    ...lesson,
    sections: lesson.sections.map((section) => (isRecord(section) && Array.isArray(section.blocks) ? { ...section, blocks: section.blocks.filter(keep) } : section)),
  };
}

const OPERATIONS: Record<string, (a: number, b: number) => number> = {
  '+': (a, b) => a + b, '-': (a, b) => a - b, '−': (a, b) => a - b, '×': (a, b) => a * b, '*': (a, b) => a * b, '÷': (a, b) => a / b, '/': (a, b) => a / b,
};

/** Works out plain sums like "24 ÷ 6", or undefined if the question is anything else. */
export function solve(question: string): number | undefined {
  const [, a, op, b] = question.match(/^(?:what is |solve:? ?)?(\d+(?:\.\d+)?) ?([-+−×*÷/]) ?(\d+(?:\.\d+)?)(?: ?=)?(?: ?[?_]+)?$/i) ?? [];
  if (!op || (Number(b) === 0 && '÷/'.includes(op))) return undefined;
  return OPERATIONS[op](Number(a), Number(b));
}

interface Choice { question: string; options: (string | number)[]; right?: number; explanation?: string }

const isFraction = (value: string | number) => /[/⁄½⅓⅔¼¾⅛⅜⅝⅞]|\d\.\d/.test(String(value));

/** "What fraction...?" can never be answered by 4. */
const isRightKind = ({ question, options, right }: Choice) =>
  !/\b(what|which) fraction\b|\bas a fraction\b/i.test(question) || options.some((o) => Number.isNaN(Number(o)) && !isFraction(o)) || (right !== undefined && isFraction(options[right]));

const isSound = ({ question, options, right }: Choice) =>
  isRightKind({ question, options, right }) && options.length >= 2 && right !== undefined && options.every((option, i) => !options.slice(0, i).some((other) => same(option, other)));

const mathChoice = ({ question, answer, answerOptions, explanation }: Extract<LessonContentV2, { type: 'math' }>['problems'][number]): Choice => {
  const solved = solve(question.trim());
  const index = answerOptions.findIndex((option) => same(option, answer));
  // Spark does the sum too: an answer key that is wrong is worse than a missing question.
  const wrong = solved !== undefined && Number.isFinite(Number(answer)) && Math.abs(solved - Number(answer)) > 0.011;
  return { question, options: answerOptions, right: wrong ? undefined : validIndex(answerOptions, index), explanation };
};

const choice = (q: { question: string; options: string[]; correctIndex?: number; explanation?: string }): Choice => ({
  question: q.question, options: q.options, right: validIndex(q.options, q.correctIndex), explanation: q.explanation,
});

function choices(lesson: LessonContentV2): Choice[] {
  switch (lesson.type) {
    case 'quiz': return lesson.questions.map(choice);
    case 'math': return lesson.problems.map(mathChoice);
    case 'flashcard': return [];
    case 'flexible': return lesson.sections.flatMap((s) => s.blocks.flatMap((b) => (b.type === 'question' && b.options?.length ? [choice({ ...b, options: b.options })] : [])));
  }
}

const words = (text: string) => text.split(/\s+/).filter(Boolean).length;
const MAX_WORDS = 120;
const MAX_HEADING = 34;

/** A flaw, in words the AI can act on. Heavier ones matter more when choosing between imperfect attempts. */
export interface Problem { text: string; weight: number }

/** What is wrong with a lesson. Empty means it is ready for children. */
export function findProblems(lesson: LessonContentV2): Problem[] {
  const problems: Problem[] = [];
  const add = (weight: number, text: string) => problems.push({ text, weight });
  const all = choices(lesson);
  const name = ({ question }: Choice) => `"${question.slice(0, 60)}"`;

  const broken = all.filter((c) => !isSound(c));
  if (broken.length) add(2 * broken.length, `These questions have a wrong answer key, repeated options, or an answer of the wrong kind: ${broken.map(name).join(', ')}.`);
  const unexplained = all.filter((c) => !c.explanation?.trim());
  if (unexplained.length) add(unexplained.length, `These questions have no explanation: ${unexplained.map(name).join(', ')}.`);
  if (all.some((c) => /\b([Oo]ption|[Aa]nswer|[Cc]hoice)s? [A-D]\b/.test(c.explanation ?? ''))) add(2, 'Explanations must not mention letters, because the options are shuffled.');

  if (lesson.type === 'flexible') {
    const prose = lesson.sections.flatMap((s) => [s.heading ?? '', ...s.blocks.map((b) => (b.type === 'text' ? b.content : b.type === 'story' ? b.narrative : ''))]).join('\n');
    if (/\b(aboard|our train|this station|next (stop|station)|(station|stop) \d)/i.test(prose)) add(2, 'Do not mention trains, stations, stops or boarding.');
    // Each missing section outweighs any flaw within one.
    if (lesson.sections.length < 3) add(10 * (3 - lesson.sections.length), 'Write 4 to 6 sections.');
    const bare = lesson.sections.filter((s) => !s.blocks.some((b) => b.type === 'diagram' || (b.type === 'picture' && b.picture)));
    if (bare.length > 1) add(bare.length - 1, `These sections have no valid diagram or picture: ${bare.map((s) => `"${s.heading ?? ''}"`).join(', ')}. Give each a diagram, or a picture from the list, that truly fits.`);
    for (const { heading, blocks } of lesson.sections) {
      const where = `Section "${heading ?? ''}"`;
      const length = blocks.reduce((sum, b) => sum + (b.type === 'text' ? words(b.content) : b.type === 'story' ? words(b.narrative) : 0), 0);
      if (!heading || heading.length > MAX_HEADING) add(1, `${where} needs a heading of at most 28 characters.`);
      if (length > MAX_WORDS) add(1, `${where} has ${length} words of reading. Keep it under 70.`);
      if (!blocks.some((b) => b.type === 'question' && b.options?.length)) add(3, `${where} has no question with options.`);
    }
  }
  return problems;
}

/** An even shuffle that remembers where the right answer went. */
function shuffled<T>(options: T[], right: number, random: () => number): { options: T[]; right: number } {
  // "Both of these" and the like only make sense where they were written.
  if (options.some((o) => /\b(all|none|both) (of|the)\b|\babove\b|\bbelow\b/i.test(String(o)))) return { options, right };
  const order = options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { options: order.map((i) => options[i]), right: order.indexOf(right) };
}

/** The final touch: broken questions out, options shuffled, so no position is the likely answer. Undefined if nothing is left to teach. */
export function polish(lesson: LessonContentV2, random: () => number = Math.random): LessonContentV2 | undefined {
  switch (lesson.type) {
    case 'flashcard':
      return lesson;
    case 'quiz': {
      const questions = lesson.questions.filter((q) => isSound(choice(q))).map((q) => {
        const { options, right } = shuffled(q.options, q.correctIndex, random);
        return { ...q, options, correctIndex: right };
      });
      return questions.length ? { ...lesson, questions } : undefined;
    }
    case 'math': {
      const problems = lesson.problems.filter((p) => isSound(mathChoice(p))).map((p) => ({ ...p, answerOptions: shuffled(p.answerOptions, 0, random).options }));
      return problems.length ? { ...lesson, problems } : undefined;
    }
    case 'flexible': {
      const sections = lesson.sections.map((section) => ({
        ...section,
        blocks: section.blocks.flatMap((block): ContentBlock[] => {
          if (block.type === 'picture') return block.picture ? [block] : [];
          if (block.type !== 'question' || !block.options?.length) return [block];
          if (!isSound(choice({ ...block, options: block.options }))) return [];
          const { options, right } = shuffled(block.options, block.correctIndex!, random);
          return [{ ...block, options, correctIndex: right }];
        }),
      })).filter((section) => section.blocks.length);
      return sections.length ? { ...lesson, sections } : undefined;
    }
  }
}
