ALTER POLICY attendance_read_own_or_staff ON public.attendance_records USING ((trainee_id = (SELECT public.my_trainee_id())) OR (SELECT public.is_staff()));
ALTER POLICY attendance_staff_manage ON public.attendance_records USING ((SELECT public.is_staff())) WITH CHECK ((SELECT public.is_staff()));
ALTER POLICY "Staff can read all sprout attendance" ON public.sprout_attendance_days USING ((SELECT public.is_staff()));
ALTER POLICY "Learners can read their own sprout attendance" ON public.sprout_attendance_days USING (trainee_id = (SELECT public.my_trainee_id()));
COMMENT ON POLICY attendance_read_own_or_staff ON public.attendance_records IS 'Owner/staff access unchanged; evaluate identity helpers once per statement rather than per attendance row.';
COMMENT ON POLICY attendance_staff_manage ON public.attendance_records IS 'Staff-only writes unchanged; evaluate staff authorization once per statement.';