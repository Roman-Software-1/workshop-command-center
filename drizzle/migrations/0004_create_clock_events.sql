CREATE TABLE public.clock_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('in', 'break', 'out')),
  break_kind TEXT CHECK (break_kind IS NULL OR break_kind IN ('bathroom', 'coffee', 'general')),
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  source TEXT NOT NULL DEFAULT 'panel' CHECK (source IN ('panel', 'rize'))
);

CREATE INDEX clock_events_at_idx ON public.clock_events (at DESC);

GRANT SELECT ON public.clock_events TO anon, authenticated;
GRANT ALL ON public.clock_events TO service_role;

ALTER TABLE public.clock_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read clock events"
  ON public.clock_events
  FOR SELECT
  TO anon, authenticated
  USING (true);