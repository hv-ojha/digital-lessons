-- What each AI call cost. Read and written only by the server, with SUPABASE_SECRET_KEY.
CREATE TABLE IF NOT EXISTS public.ai_costs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  correlation_id VARCHAR(255) NOT NULL,
  lesson_id VARCHAR(255),
  model VARCHAR(100) NOT NULL,
  input_tokens INTEGER NOT NULL,
  output_tokens INTEGER NOT NULL,
  cached_tokens INTEGER DEFAULT 0,
  cost DECIMAL(10, 6) NOT NULL,
  metadata JSONB,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ai_costs_lesson_id ON public.ai_costs(lesson_id);
CREATE INDEX IF NOT EXISTS idx_ai_costs_timestamp ON public.ai_costs(timestamp);

-- No policies: nobody but the server.
ALTER TABLE public.ai_costs ENABLE ROW LEVEL SECURITY;
