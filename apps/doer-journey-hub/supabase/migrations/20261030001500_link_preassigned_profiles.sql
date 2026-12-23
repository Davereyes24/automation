-- Staff can be given a role before their first sign-in: insert a profile with
-- the email and role but no user_id, and it is linked here on signup.
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  UPDATE public.profiles
     SET user_id = NEW.id
   WHERE id = (
     SELECT id FROM public.profiles
      WHERE user_id IS NULL AND lower(email) = lower(NEW.email)
      ORDER BY created_at
      LIMIT 1
   );
  IF FOUND THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.profiles (user_id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email,'@',1)),
    NEW.email,
    COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'learner')
  );
  RETURN NEW;
END; $function$;
