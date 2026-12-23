ALTER TABLE public.trainees ADD COLUMN IF NOT EXISTS rematch_path text;
CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.app_settings TO authenticated;
GRANT ALL ON public.app_settings TO service_role;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users read settings" ON public.app_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "Staff insert settings" ON public.app_settings FOR INSERT TO authenticated WITH CHECK (public.is_staff());
CREATE POLICY "Staff update settings" ON public.app_settings FOR UPDATE TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());
CREATE POLICY "Staff delete settings" ON public.app_settings FOR DELETE TO authenticated USING (public.is_staff());