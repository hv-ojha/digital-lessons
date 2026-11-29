type Level = 'debug' | 'info' | 'warn' | 'error';
const LEVELS: Level[] = ['debug', 'info', 'warn', 'error'];

/** One JSON line per event. Never pass lesson text or topics: children write them. */
export function log(level: Level, event: string, context: Record<string, unknown> = {}) {
  const minimum = LEVELS.indexOf((process.env.LOG_LEVEL?.toLowerCase() ?? 'info') as Level);
  if (LEVELS.indexOf(level) < minimum) return;

  const { error, ...rest } = context;
  const line = JSON.stringify({
    level,
    time: new Date().toISOString(),
    event,
    ...rest,
    ...(error !== undefined && { error: error instanceof Error ? (error.stack ?? error.message) : error }),
  });
  (level === 'error' ? console.error : console.log)(line);
}
