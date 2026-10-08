
-- Lock down internal-only SECURITY DEFINER functions
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enforce_reader_signup_cap() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validate_newsroom_update() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_old_stories() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.normalize_url(text) FROM PUBLIC, anon, authenticated;

-- Tighten the always-true INSERT policy on signup_waitlist
DROP POLICY IF EXISTS "Anyone can join waitlist" ON public.signup_waitlist;
CREATE POLICY "Anonymous visitors can join waitlist"
ON public.signup_waitlist
FOR INSERT
TO anon, authenticated
WITH CHECK (
  email IS NOT NULL
  AND length(email) BETWEEN 3 AND 320
  AND position('@' in email) > 1
);
