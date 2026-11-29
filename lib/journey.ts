import type { ImageData, InteractiveLesson, LessonContent, MathPracticeLesson, QuizLesson, ReadingLesson } from '@/types/lesson-content';
import { describeDiagram } from '@/types/diagram';
import type { ContentBlock, FlexibleLesson } from '@/types/lesson-content-v2';

export interface Question {
  prompt: string;
  options: (string | number)[];
  /** Undefined means there is no single right answer, so the question is not scored. */
  correctIndex?: number;
  /** Shown when the answer is missing from the options. */
  answer?: string;
  explanation?: string;
  feedback?: { correct?: string; incorrect?: string };
  hint?: string;
  image?: ImageData;
}

/** One stop on the journey: one thing to read, or one thing to answer. */
export type Stop = { kind: 'read'; heading?: string; blocks: ContentBlock[] } | { kind: 'question'; heading?: string; question: Question };

export type JourneyLesson = QuizLesson | MathPracticeLesson | InteractiveLesson | ReadingLesson | FlexibleLesson;
export type AnyLesson = LessonContent | FlexibleLesson;

/** The index if it points at an option, else undefined: a bad answer key must not be scored. */
export const validIndex = (options: readonly unknown[], index?: number) =>
  index !== undefined && Number.isInteger(index) && index >= 0 && index < options.length ? index : undefined;

/** The model mixes 42, "42" and "42.0". */
export const same = (a: string | number, b: string | number) => {
  const [x, y] = [String(a).trim(), String(b).trim()];
  return x === y || (x !== '' && y !== '' && Number(x) === Number(y));
};

const ask = (question: Question, heading?: string): Stop => ({
  kind: 'question',
  heading,
  question: { ...question, correctIndex: validIndex(question.options, question.correctIndex) },
});

/** Splits a section at its questions, so each question is asked right after what it is about. */
function sectionStops({ heading, blocks }: FlexibleLesson['sections'][number]): Stop[] {
  const stops: Stop[] = [];
  let reading: ContentBlock[] = [];
  const flush = () => {
    if (reading.length) stops.push({ kind: 'read', heading, blocks: reading });
    reading = [];
  };
  for (const block of blocks) {
    if (block.type === 'question' && block.options?.length) {
      flush();
      const { question: prompt, options, correctIndex, explanation } = block;
      stops.push(ask({ prompt, options, correctIndex, explanation }, heading));
    } else {
      reading.push(block);
    }
  }
  flush();
  return stops;
}

export function toStops(lesson: JourneyLesson): Stop[] {
  switch (lesson.type) {
    case 'quiz':
      return lesson.questions.map(({ question, ...rest }) => ask({ ...rest, prompt: question }));
    case 'math':
      return lesson.problems.map(({ question, answer, answerOptions, ...rest }) =>
        ask({ ...rest, prompt: question, options: answerOptions, answer: String(answer), correctIndex: answerOptions.findIndex((option) => same(option, answer)) }),
      );
    case 'interactive':
      return lesson.steps.map(({ instruction, ...rest }) => ask({ ...rest, prompt: instruction }));
    case 'reading':
      return [
        ...lesson.sections.map(({ heading, content, image, callout }): Stop => ({
          kind: 'read',
          heading,
          blocks: [
            { type: 'text', content },
            ...(image ? [{ type: 'visual' as const, image, description: image.alt }] : []),
            ...(callout ? [{ type: 'callout' as const, variant: callout.type === 'info' ? ('remember' as const) : callout.type, content: callout.text }] : []),
          ],
        })),
        ...(lesson.comprehensionQuestions ?? []).map(({ question, ...rest }) => ask({ ...rest, prompt: question })),
      ];
    case 'flexible': {
      const { summary, nextSteps } = lesson.conclusion ?? {};
      const ending: ContentBlock[] = [
        ...(summary ? [{ type: 'text' as const, content: summary }] : []),
        ...(nextSteps?.length ? [{ type: 'takeaway' as const, points: nextSteps }] : []),
      ];
      return [...lesson.sections.flatMap(sectionStops), ...(ending.length ? [{ kind: 'read' as const, heading: 'Looking back', blocks: ending }] : [])];
    }
  }
}

/** A missed question comes back this many times at most. */
const MAX_REDELIVERIES = 2;

export interface Journey {
  stops: Stop[];
  /** Indexes into `stops`, in travelling order. Missed questions are added to the end. */
  route: number[];
  /** Where we are in `route`. -1 is the platform, route.length is the terminus. */
  position: number;
  /** First answers only: coming back and getting it right is learning, not scoring. */
  first: Record<number, number>;
  selected: number | null;
  answered: boolean;
  /** 0 to 1, and never backwards, even when the route grows. */
  travelled: number;
}

export type JourneyAction = { type: 'go' } | { type: 'back' } | { type: 'select'; index: number } | { type: 'answer'; index: number } | { type: 'restart' };

export const startJourney = (stops: Stop[]): Journey => ({
  stops, route: stops.map((_, i) => i), position: -1, first: {}, selected: null, answered: false, travelled: 0,
});

export const currentStop = (journey: Journey): Stop | undefined => journey.stops[journey.route[journey.position]];
export const isRedelivery = ({ route, position }: Journey) => route.indexOf(route[position]) < position;

const isWrong = (stop: Stop | undefined, index: number) =>
  stop?.kind === 'question' && stop.question.correctIndex !== undefined && stop.question.correctIndex !== index;

export function score({ stops, first }: Journey) {
  const graded = stops.flatMap((stop, i) => (stop.kind === 'question' && stop.question.correctIndex !== undefined ? [i] : []));
  const missed = graded.filter((i) => i in first && isWrong(stops[i], first[i]));
  return { total: graded.length, correct: graded.filter((i) => i in first).length - missed.length, missed };
}

export function travel(journey: Journey, action: JourneyAction): Journey {
  const { route, position, stops } = journey;
  switch (action.type) {
    case 'go': {
      const stop = currentStop(journey);
      if (position >= route.length || (stop?.kind === 'question' && !journey.answered)) return journey;
      return moveTo(journey, position + 1);
    }
    case 'back':
      // Answers stand, so only reading can be looked at again.
      return position > 0 && stops[route[position - 1]].kind === 'read' ? moveTo(journey, position - 1) : journey;
    case 'select':
      return journey.answered ? journey : { ...journey, selected: action.index };
    case 'answer': {
      const stop = currentStop(journey);
      if (stop?.kind !== 'question' || journey.answered) return journey;
      const index = route[position];
      const visits = route.slice(0, position + 1).filter((i) => i === index).length;
      const redeliver = isWrong(stop, action.index) && visits <= MAX_REDELIVERIES;
      return {
        ...journey,
        selected: action.index,
        answered: true,
        first: index in journey.first ? journey.first : { ...journey.first, [index]: action.index },
        route: redeliver ? [...route, index] : route,
      };
    }
    case 'restart':
      return startJourney(stops);
  }
}

function moveTo(journey: Journey, position: number): Journey {
  // The platform is 0 and the terminus 1, with every stop in between.
  const here = (position + 1) / (journey.route.length + 1);
  // Going back to a reading after it was left must not trap anyone behind an answered question.
  const index = journey.route[position];
  const wasAnswered = journey.stops[index]?.kind === 'question' && journey.route.indexOf(index) === position && index in journey.first;
  return { ...journey, position, travelled: Math.max(journey.travelled, here), selected: wasAnswered ? journey.first[index] : null, answered: wasAnswered };
}

const plain = (markdown: string) => markdown.replace(/[*_`#>|]/g, ' ').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\s+/g, ' ').trim();

/** What to read out loud at a stop. */
export function spokenText(stop: Stop): string {
  if (stop.kind === 'question') return [stop.question.prompt, ...stop.question.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}`)].map((t) => plain(String(t))).join('. ');
  const parts = stop.blocks.flatMap((block) => {
    switch (block.type) {
      case 'text': return [block.content];
      case 'visual': return [block.caption ?? block.description];
      case 'question': return [block.question];
      case 'example': return [block.title, block.content, block.highlight];
      case 'activity': return [block.instruction, ...(block.steps ?? []), block.tip];
      case 'takeaway': return block.points;
      case 'story': return [block.narrative];
      case 'callout': return [block.title, block.content];
      case 'diagram': return [describeDiagram(block.diagram), block.caption];
      case 'picture': return [block.caption];
    }
  });
  return [stop.heading, ...parts].filter((t): t is string => !!t).map(plain).join('. ');
}
