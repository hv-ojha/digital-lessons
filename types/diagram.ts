import { z } from 'zod';

/** Every picture Spark can show. The AI may only choose from these; each one is drawn in components/picture.tsx. */
export const PICTURES = [
  'sun', 'moon', 'star', 'cloud', 'rain', 'snow', 'wind', 'lightning', 'rainbow', 'mountain', 'volcano', 'sea',
  'river', 'island', 'soil', 'rock', 'fire', 'water', 'earth', 'planet', 'rocket', 'satellite', 'seed', 'sprout',
  'roots', 'leaf', 'flower', 'tree', 'palm', 'crop', 'apple', 'mango', 'banana', 'orange', 'grapes', 'coconut',
  'carrot', 'tomato', 'potato', 'onion', 'brinjal', 'peas', 'parrot', 'fish', 'butterfly', 'caterpillar', 'cocoon', 'egg',
  'tadpole', 'frog', 'bird', 'cow', 'elephant', 'tiger', 'snake', 'bee', 'ant', 'heart', 'lungs', 'brain',
  'eye', 'ear', 'tooth', 'bone', 'hand', 'magnet', 'battery', 'bulb', 'wire', 'gear', 'atom', 'beaker',
  'thermometer', 'microscope', 'telescope', 'prism', 'scales', 'wheel', 'ramp', 'robot', 'computer', 'factory', 'house', 'school',
  'temple', 'fort', 'book', 'pencil', 'scroll', 'letter', 'clock', 'calendar', 'coin', 'key', 'lamp', 'drum',
  'charkha', 'crown', 'pot', 'bowl', 'bread', 'milk', 'train', 'ship', 'car', 'bicycle', 'aeroplane', 'kite',
  'ball',
] as const;
export type PictureName = (typeof PICTURES)[number];

/** A name Spark does not know means no picture, never a rejected lesson. */
export const PictureSchema = z.enum(PICTURES).optional().catch(undefined);

const label = z.string().trim().min(1).max(60);
const item = z.object({ label, picture: PictureSchema });
const side = z.object({ label, picture: PictureSchema, points: z.array(label).min(1).max(4) });
const finite = z.number();

/** What a diagram says. How it looks is entirely up to components/journey/diagram.tsx. */
export const DiagramSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('cycle'), steps: z.array(item).min(3).max(6) }),
  z.object({ kind: z.literal('steps'), steps: z.array(item).min(2).max(6) }),
  z.object({ kind: z.literal('compare'), left: side, right: side }),
  z.object({ kind: z.literal('parts'), whole: item, parts: z.array(z.object({ label, note: z.string().trim().max(80).optional() })).min(2).max(6) }),
  z.object({ kind: z.literal('timeline'), events: z.array(z.object({ when: z.string().trim().min(1).max(16), label, picture: PictureSchema })).min(2).max(7) }),
  z.object({ kind: z.literal('numberline'), from: finite, to: finite, step: finite.positive(), marks: z.array(z.object({ at: finite, label: z.string().trim().max(24).optional() })).min(1).max(6) })
    .refine((d) => d.from < d.to && (d.to - d.from) / d.step <= 24, 'a number line needs from < to and at most 24 steps')
    .refine((d) => d.marks.every(({ at }) => at >= d.from && at <= d.to), 'every mark must lie on the number line'),
  z.object({ kind: z.literal('graph'), bars: z.array(z.object({ label, value: finite.nonnegative() })).min(2).max(8), unit: z.string().trim().max(16).optional() })
    .refine((d) => d.bars.some((bar) => bar.value > 0), 'a graph needs at least one value above 0'),
  z.object({ kind: z.literal('fraction'), fractions: z.array(z.object({ shaded: z.int().nonnegative(), parts: z.int().min(1).max(12) })).min(1).max(4) })
    .refine((d) => d.fractions.every((f) => f.shaded <= f.parts), 'shaded cannot be more than parts'),
]);
export type Diagram = z.infer<typeof DiagramSchema>;

const list = (items: string[]) => items.join(', then ');

/** The same facts in words, for screen readers and for reading aloud. */
export function describeDiagram(d: Diagram): string {
  switch (d.kind) {
    case 'cycle':
      return `A cycle: ${list(d.steps.map((s) => s.label))}, and back to ${d.steps[0].label}`;
    case 'steps':
      return `In order: ${list(d.steps.map((s) => s.label))}`;
    case 'compare':
      return [d.left, d.right].map((s) => `${s.label}: ${s.points.join(', ')}`).join('. ');
    case 'parts':
      return `${d.whole.label}: ${d.parts.map((p) => (p.note ? `${p.label}, ${p.note}` : p.label)).join('; ')}`;
    case 'timeline':
      return d.events.map((e) => `${e.when}: ${e.label}`).join('. ');
    case 'numberline':
      return `A number line from ${d.from} to ${d.to}, marked at ${d.marks.map((m) => (m.label ? `${m.at}, ${m.label}` : m.at)).join('; ')}`;
    case 'graph':
      return d.bars.map((b) => `${b.label}: ${b.value}${d.unit ? ` ${d.unit}` : ''}`).join(', ');
    case 'fraction':
      return d.fractions.map((f) => `${f.shaded} of ${f.parts} equal parts`).join(', ');
  }
}
