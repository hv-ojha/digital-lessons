import { generateLessonJson } from '@/lib/ai/generator-json';
import { getMonthSpend, monthlyBudget } from '@/lib/ai/cost-tracker';
import { failLesson } from '@/lib/db/lessons-server';
import { saveResult } from '@/lib/lesson-generation-service';
import { log } from '@/lib/observability/logger';
import { inngest } from './client';

export const generateLessonFunction = inngest.createFunction(
  {
    id: 'generate-lesson',
    name: 'Generate Lesson Content',
    retries: 2,
    // Runs once, after the last retry.
    onFailure: async ({ event }) => failLesson(event.data.event.data.lessonId),
  },
  { event: 'lesson/generate.requested' },
  async ({ event, step }) => {
    const { lessonId, outline, lessonType } = event.data;

    // Separate steps, so a failed save does not pay for the AI again.
    const result = await step.run('generate', async () => {
      const generated = await generateLessonJson(outline, lessonType ?? undefined, lessonId);
      if (!generated.success && generated.retryable) throw new Error('AI provider unavailable');
      return generated;
    });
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
