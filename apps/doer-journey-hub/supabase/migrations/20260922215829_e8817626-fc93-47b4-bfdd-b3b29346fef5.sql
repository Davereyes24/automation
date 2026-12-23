ALTER TABLE public.trainees
  ADD COLUMN IF NOT EXISTS avatar_doer text,
  ADD COLUMN IF NOT EXISTS avatar_hair text,
  ADD COLUMN IF NOT EXISTS avatar_hair_color text,
  ADD COLUMN IF NOT EXISTS avatar_backdrop smallint;