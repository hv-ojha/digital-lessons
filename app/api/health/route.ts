import { NextResponse } from 'next/server';
import { log } from '@/lib/observability/logger';

export const dynamic = 'force-dynamic';

/** GET /api/health - public, so it says only whether the app is configured. Details go to the logs. */
export async function GET() {
  const required = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY',
    process.env.AI_PROVIDER === 'openai' ? 'OPENAI_API_KEY' : 'GEMINI_API_KEY',
    ...(process.env.NODE_ENV === 'production' ? ['SUPABASE_SECRET_KEY', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'] : []),
  ];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) log('error', 'config_missing', { missing });

  return NextResponse.json({ status: missing.length ? 'error' : 'ok' }, { status: missing.length ? 500 : 200 });
}
