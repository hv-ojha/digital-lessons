import { Client } from 'langsmith';
import { log } from '../observability/logger';

/** Undefined unless tracing is switched on. Traces hold topics and lessons, so they leave the logs' privacy rule behind. */
export const tracer =
  process.env.LANGCHAIN_TRACING_V2 === 'true'
    ? new Client({ apiKey: process.env.LANGSMITH_API_KEY, apiUrl: process.env.LANGCHAIN_ENDPOINT || 'https://api.smith.langchain.com' })
    : undefined;

/** A serverless function may be frozen as soon as it answers, so traces must be sent first. A tracing problem never fails a lesson. */
export async function sendTraces() {
  try {
    await Promise.race([tracer?.awaitPendingTraceBatches(), new Promise((resolve) => setTimeout(resolve, 3000))]);
  } catch (error) {
    log('warn', 'traces_not_sent', { error });
  }
}
