ALTER TABLE public.panel_goals
  ADD COLUMN IF NOT EXISTS work_days integer[] NOT NULL DEFAULT ARRAY[1, 2, 3, 4, 5],
  ADD COLUMN IF NOT EXISTS chart_mode text NOT NULL DEFAULT 'line' CHECK (chart_mode IN ('line', 'bar')),
  ADD COLUMN IF NOT EXISTS chart_range integer NOT NULL DEFAULT 7 CHECK (chart_range IN (7, 14));