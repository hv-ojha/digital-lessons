import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createClient } from './server';

/**
 * Server-only client for writes. Never import this from a client component.
 */
export async function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) {
    // Without it costs cannot be recorded, so the budget could never stop spending.
    if (process.env.NODE_ENV === 'production') throw new Error('SUPABASE_SECRET_KEY is not set');
    // shortcut: local development works without the key until 20261129000000_lock_down_public_writes.sql is applied. Delete this line then.
    return createClient();
  }

  return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
