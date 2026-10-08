-- Always enforce reader cap regardless of supplied metadata
CREATE OR REPLACE FUNCTION public.enforce_reader_signup_cap()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _limit int;
  _count int;
BEGIN
  SELECT reader_signup_limit INTO _limit FROM public.app_settings WHERE id = true;
  SELECT count(*) INTO _count FROM public.profiles WHERE account_type = 'reader';
  IF _count >= _limit THEN
    RAISE EXCEPTION 'Reader signup limit reached' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

-- Force new profiles to 'reader' — never trust raw_user_meta_data.account_type
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name, account_type)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    'reader'
  );
  RETURN NEW;
END;
$$;

-- Grant admin only based on the verified auth.users email, not the spoofable profile row
CREATE OR REPLACE FUNCTION public.auto_grant_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _real_email text;
BEGIN
  SELECT email INTO _real_email FROM auth.users WHERE id = NEW.user_id;
  IF lower(coalesce(_real_email, '')) = 'admin@spoovio.com' THEN
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.user_id, 'admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;