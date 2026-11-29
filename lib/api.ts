import { NextResponse } from 'next/server';
import { log } from './observability/logger';
import { refuseIfOverBudget } from './ai/cost-tracker';
import { countLessonsToday } from './db/lessons-server';

// shortcut: one limit for everyone, so a single visitor can use up the day. Add a limit per visitor once there is sign-in or a shared store.
async function refuseIfDayIsFull() {
  if ((await countLessonsToday()) < (Number(process.env.DAILY_LESSON_LIMIT) || 200)) return null;
  log('error', 'daily_limit_reached');
  return NextResponse.json({ error: 'Spark has written all its lessons for today. Please come back tomorrow.' }, { status: 429 });
}

/** Both checks every request that spends AI money must pass. */
export const refuseToSpend = async () => (await refuseIfOverBudget()) ?? (await refuseIfDayIsFull());

/** Logs the real error and tells the caller nothing about it. */
export function serverError(event: string, error: unknown) {
  log('error', event, { error });
  return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
}
