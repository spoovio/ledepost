-- Remove the 100-reader sign-up cap.
-- The waitlist table, app_settings row and reader_signup_status() function are kept
-- (harmless, and the existing waitlist entries stay visible in the admin page).
DROP TRIGGER IF EXISTS trg_enforce_reader_signup_cap ON auth.users;
DROP FUNCTION IF EXISTS public.enforce_reader_signup_cap();
