ALTER TABLE public.xp_events ADD COLUMN source_key text;
CREATE UNIQUE INDEX xp_events_one_reward_per_source
  ON public.xp_events (trainee_id, source_key)
  WHERE source_key IS NOT NULL;