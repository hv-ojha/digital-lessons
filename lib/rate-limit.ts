import { Ratelimit } from '@upstash/ratelimit';
import { NextResponse } from 'next/server';
import { getRedis } from './redis';
import { log } from './observability/logger';

// Per address, and a whole school often shares one. The monthly budget is what caps cost.
const PER_MINUTE = { read: 120, create: 30 };

/** New lessons a day for everyone together, so one visitor cannot use up the AI's daily quota unnoticed. */
const perDay = () => Number(process.env.DAILY_LESSON_LIMIT) || 200;

const limiters = new Map<string, Ratelimit>();

type Kind = keyof typeof PER_MINUTE | 'daily';

function getLimiter(kind: Kind) {
  const redis = getRedis();
  if (redis && !limiters.has(kind)) {
    const limiter = kind === 'daily' ? Ratelimit.fixedWindow(perDay(), '1 d') : Ratelimit.slidingWindow(PER_MINUTE[kind], '1 m');
    limiters.set(kind, new Ratelimit({ redis, limiter, prefix: `spark:${kind}` }));
  }
  return limiters.get(kind);
}

// shortcut: the first x-forwarded-for entry is only trustworthy behind a proxy that sets it (Vercel does), revisit if self-hosted.
const clientIp = (request: Request) =>
  request.headers.get('x-forwarded-for')?.split(',')[0].trim() || request.headers.get('x-real-ip') || 'unknown';

/** A response to send back if the caller must be refused, otherwise null. */
export async function refuseIfLimited(request: Request, kind: Kind): Promise<NextResponse | null> {
  // Reads are cheap, and locally there is usually no Redis. Creating costs money, so in production it must fail closed.
  const mustLimit = kind !== 'read' && process.env.NODE_ENV === 'production';
  const unavailable = () =>
    mustLimit ? NextResponse.json({ error: 'Spark is not taking new lessons right now. Please try again later.' }, { status: 503 }) : null;

  try {
    const limiter = getLimiter(kind);
    if (!limiter) {
      if (mustLimit) log('error', 'rate_limiter_not_configured');
      return unavailable();
    }

    const { success, reset, reason } = await limiter.limit(kind === 'daily' ? 'everyone' : clientIp(request));
    // The library allows requests it could not check in time.
    if (reason === 'timeout') throw new Error('Rate limiter timed out');
    if (success) return null;

    if (kind === 'daily') log('error', 'daily_limit_reached');
    const seconds = Math.max(1, Math.ceil((reset - Date.now()) / 1000));
    return NextResponse.json(
      { error: kind === 'daily' ? 'Spark has written all its lessons for today. Please come back tomorrow.' : 'Too many requests. Please wait a minute and try again.' },
      { status: 429, headers: { 'Retry-After': String(seconds) } },
    );
  } catch (error) {
    log('error', 'rate_limit_failed', { error });
    return unavailable();
  }
}
