import { NextResponse } from 'next/server';
import { log } from './observability/logger';
import { refuseIfLimited } from './rate-limit';
import { refuseIfOverBudget } from './ai/cost-tracker';

/** Both checks every request that spends AI money must pass. */
export const refuseToSpend = async (request: Request) => (await refuseIfLimited(request, 'create')) ?? (await refuseIfOverBudget());

/** Logs the real error and tells the caller nothing about it. */
export function serverError(event: string, error: unknown) {
  log('error', event, { error });
  return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 });
}
