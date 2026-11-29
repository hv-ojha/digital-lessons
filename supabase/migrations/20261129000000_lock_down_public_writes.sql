-- The publishable key is public, so it may only read lessons. The server writes
-- with SUPABASE_SECRET_KEY, which bypasses RLS.
--
-- BEFORE APPLYING: set SUPABASE_SECRET_KEY and deploy, or creating lessons will fail.

BEGIN;

-- Drop by catalogue, not by name: earlier fix scripts left differently named policies.
DO $$
DECLARE p RECORD;
BEGIN
  FOR p IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('lessons', 'ai_costs')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', p.policyname, p.tablename);
  END LOOP;
END $$;

ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.lessons FROM anon, authenticated;
GRANT SELECT ON public.lessons TO anon, authenticated;
CREATE POLICY "Anyone can read lessons" ON public.lessons FOR SELECT TO anon, authenticated USING (true);

-- Costs are private: no policy and no grant means only the secret key can touch them.
DO $$
BEGIN
  IF to_regclass('public.ai_costs') IS NOT NULL THEN
    ALTER TABLE public.ai_costs ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.ai_costs FROM anon, authenticated;
  END IF;
  IF to_regclass('public.daily_cost_summary') IS NOT NULL THEN
    REVOKE ALL ON public.daily_cost_summary FROM anon, authenticated;
  END IF;
END $$;

-- Live updates on the home page need the table in this publication.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'lessons')
  THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.lessons;
  END IF;
END $$;

COMMIT;
