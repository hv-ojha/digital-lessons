import { generateLessonJson } from '@/lib/ai/generator-json';
import { getMonthSpend, monthlyBudget } from '@/lib/ai/cost-tracker';
import { failLesson, isCurrentAttempt } from '@/lib/db/lessons-server';
import { saveResult } from '@/lib/lesson-generation-service';
import { log } from '@/lib/observability/logger';
import { inngest } from './client';

export const generateLessonFunction = inngest.createFunction(
  {
    id: 'generate-lesson',
    name: 'Generate Lesson Content',
    retries: 2,
    // A whole class posting at once waits its turn, instead of using up the AI's limits together.
    concurrency: 3,
    throttle: { limit: 10, period: '1m', burst: 10 },
    // Runs once, after the last retry.
    onFailure: async ({ event }) => failLesson(event.data.event.data.lessonId),
  },
  { event: 'lesson/generate.requested' },
  async ({ event, step }) => {
    const { lessonId, outline, lessonType, attempt } = event.data;

    // Separate steps, so a failed save does not pay for the AI again.
    const result = await step.run('generate', async () => {
      // Checked on every try: a queue can be slow, and nobody should pay for the same lesson twice.
      if (attempt && !(await isCurrentAttempt(lessonId, attempt))) return null;
      const generated = await generateLessonJson(outline, lessonType ?? undefined, lessonId);
      if (!generated.success && generated.retryable) throw new Error('AI provider unavailable');
      return generated;
    });
    if (!result) return { lessonId, skipped: true };
    await step.run('save', () => saveResult(lessonId, result));

    return { lessonId, success: result.success };
  },
);

export const budgetAlertFunction = inngest.createFunction(
  { id: 'check-ai-budget', name: 'Check AI Budget Daily' },
  { cron: '0 9 * * *' },
  async ({ step }) => {
    const spend = await step.run('read-spend', getMonthSpend);
    const budget = monthlyBudget();
    const warnAt = Number(process.env.AI_BUDGET_WARNING_THRESHOLD) || 0.9;
    if (spend < budget * warnAt) return { spend, budget };

    const text = `AI spend this month is $${spend.toFixed(2)} of $${budget.toFixed(2)}.`;
    log('error', 'ai_budget_alert', { spend, budget });

    const webhook = process.env.ALERT_WEBHOOK_URL;
    if (webhook) {
      await step.run('send-alert', async () => {
        const response = await fetch(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
        if (!response.ok) throw new Error(`Alert webhook answered ${response.status}`);
      });
    }
    return { spend, budget, alerted: true };
  },
);

export const inngestFunctions = [generateLessonFunction, budgetAlertFunction];
