CREATE TABLE public.panel_goals (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  weekly_hours NUMERIC(5,2) NOT NULL DEFAULT 40 CHECK (weekly_hours >= 1 AND weekly_hours <= 100),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.panel_goals TO anon, authenticated;
GRANT ALL ON public.panel_goals TO service_role;

ALTER TABLE public.panel_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read panel goals"
  ON public.panel_goals
  FOR SELECT
  TO anon, authenticated
  USING (true);

INSERT INTO public.panel_goals (id, weekly_hours)
VALUES (1, 40)
ON CONFLICT (id) DO NOTHING;