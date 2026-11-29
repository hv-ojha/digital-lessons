import { NextResponse } from 'next/server';
import { createAdminClient } from '../supabase/admin';
import { fetchAll } from '../supabase/fetch-all';
import { log } from '../observability/logger';

/**
 * USD per 1M tokens. Check against https://aistudio.google.com/docs/pricing.
 */
const PRICING: Record<string, { input: number; output: number; cached?: number }> = {
  // The paid price, also when the free tier means nothing is billed.
  'gemini-4-hydrogen': { input: 1.5, output: 7.5, cached: 0.075 },
  // The price from 1 January 2027; it is half that until then.
  'gemini-3.8-flash': { input: 1.5, output: 7.5, cached: 0.15 },
  'gemini-3.5-flash-lite': { input: 0.3, output: 2.5, cached: 0.03 },
  'gpt-4o': { input: 2.5, output: 10 },
  'gpt-4': { input: 30, output: 60 },
  'gpt-3.5-turbo': { input: 0.5, output: 1.5 },
};

export function calculateCost(model: string, input: number, output: number, cached = 0): number {
  const price = PRICING[model] ?? PRICING['gemini-4-hydrogen'];
  if (!PRICING[model]) log('warn', 'ai_price_unknown', { model });
  return ((input - cached) * price.input + cached * (price.cached ?? price.input) + output * price.output) / 1_000_000;
}

interface CostEntry {
  correlation_id: string;
  lesson_id?: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  cost: number;
  metadata: Record<string, unknown>;
}

/** A lesson that has been paid for is kept even if its cost cannot be recorded. */
export async function recordCost(entry: CostEntry) {
  try {
    const supabase = await createAdminClient();
    const { error } = await supabase.from('ai_costs').insert(entry);
    if (error) throw new Error(error.message);
  } catch (error) {
    log('error', 'ai_cost_not_recorded', { error, cost: entry.cost, model: entry.model });
  }
}

/** Throws when spend cannot be read: an unknown total must never look like zero. */
export async function getMonthSpend(): Promise<number> {
  const now = new Date();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const supabase = await createAdminClient();

  const rows = await fetchAll<{ cost: number }>((from, to) =>
    supabase.from('ai_costs').select('cost').gte('timestamp', monthStart).order('id').range(from, to),
  );
  return rows.reduce((sum, row) => sum + Number(row.cost), 0);
}

export function monthlyBudget(): number {
  const budget = Number(process.env.AI_MONTHLY_BUDGET || 100);
  if (!(budget >= 0)) throw new Error('AI_MONTHLY_BUDGET must be a number of 0 or more');
  return budget;
}

// shortcut: spend is reread at most once a minute per server, so a burst can overshoot the budget slightly. Use a SQL sum if that matters.
let cachedSpend: { value: number; until: number } | null = null;
export const resetSpendCache = () => { cachedSpend = null; };

/** A response to send back if no more AI money may be spent this month, otherwise null. */
export async function refuseIfOverBudget(): Promise<NextResponse | null> {
  const refuse = () => NextResponse.json({ error: 'Spark is not taking new lessons right now. Please try again later.' }, { status: 503 });
  try {
    if (!cachedSpend || cachedSpend.until < Date.now()) cachedSpend = { value: await getMonthSpend(), until: Date.now() + 60_000 };
    if (cachedSpend.value < monthlyBudget()) return null;
    log('error', 'ai_budget_reached', { spend: cachedSpend.value });
    return refuse();
  } catch (error) {
    log('error', 'ai_budget_unknown', { error });
    return process.env.NODE_ENV === 'production' ? refuse() : null;
  }
}
