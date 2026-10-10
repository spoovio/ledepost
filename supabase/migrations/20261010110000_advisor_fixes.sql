-- Fixes for the Supabase security and performance advisors (Oct 2026).
-- Safe to run more than once.

------------------------------------------------------------------------
-- 1. SECURITY: newsroom owners may only change the fields their dashboard
--    edits. Before this, the "Owners can update their newsroom" policy let
--    an owner change any column through the API (name, slug, website,
--    scraping settings, …). Admins and the scraper (service role) are not
--    affected.
------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_newsroom_owner_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  allowed text[] := ARRAY['content_mode', 'newsletter_url', 'support_url', 'social_links', 'updated_at'];
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NOT public.has_role(auth.uid(), 'admin') THEN
    IF (to_jsonb(NEW) - allowed) IS DISTINCT FROM (to_jsonb(OLD) - allowed) THEN
      RAISE EXCEPTION 'Newsroom owners can only change content mode and profile links';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.guard_newsroom_owner_update() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_newsroom_owner_update ON public.newsrooms;
CREATE TRIGGER guard_newsroom_owner_update BEFORE UPDATE ON public.newsrooms
  FOR EACH ROW EXECUTE FUNCTION public.guard_newsroom_owner_update();

------------------------------------------------------------------------
-- 2. SECURITY: trigger functions don't need to be callable through the API.
--    (Postgres refuses to run them outside a trigger anyway; this silences
--    the advisor and removes the endpoints.)
------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.auto_grant_admin() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_profile_email() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_followers_manual_story() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_followers_update() FROM PUBLIC, anon, authenticated;

-- Left over from the removed 100-reader cap; nothing uses it any more.
DROP FUNCTION IF EXISTS public.reader_signup_status();

------------------------------------------------------------------------
-- 3. PERFORMANCE: evaluate auth.uid() once per query instead of once per
--    row in row-level-security policies. Same rules, faster.
------------------------------------------------------------------------
ALTER POLICY "Admins update app settings" ON public.app_settings USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins can delete feedback" ON public.feedback USING (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins can view all feedback" ON public.feedback USING (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Anyone signed in can submit feedback" ON public.feedback WITH CHECK ((((select auth.uid()) = user_id) AND (length(TRIM(BOTH FROM message)) > 0) AND (length(message) <= 2000)));
ALTER POLICY "Must-reads are visible on public profiles" ON public.must_reads USING ((((select auth.uid()) = user_id) OR (EXISTS (SELECT 1 FROM public_profiles p WHERE ((p.user_id = must_reads.user_id) AND p.is_public)))));
ALTER POLICY "Users add their own must-reads" ON public.must_reads WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users edit their own must-reads" ON public.must_reads USING (((select auth.uid()) = user_id)) WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users remove their own must-reads" ON public.must_reads USING (((select auth.uid()) = user_id));
ALTER POLICY "Admins update claims" ON public.newsroom_claims USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Users create their own claims" ON public.newsroom_claims WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users view their own claims" ON public.newsroom_claims USING ((((select auth.uid()) = user_id) OR has_role((select auth.uid()), 'admin'::app_role)));
ALTER POLICY "Admins manage memberships" ON public.newsroom_members USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Members can view their own memberships" ON public.newsroom_members USING ((((select auth.uid()) = user_id) OR has_role((select auth.uid()), 'admin'::app_role)));
ALTER POLICY "Admins can delete" ON public.newsroom_submissions USING (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Admins can update" ON public.newsroom_submissions USING (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Authenticated users can submit" ON public.newsroom_submissions WITH CHECK (((select auth.uid()) = submitted_by));
ALTER POLICY "Submitter can view own" ON public.newsroom_submissions USING ((((select auth.uid()) = submitted_by) OR has_role((select auth.uid()), 'admin'::app_role)));
ALTER POLICY "Owners delete updates" ON public.newsroom_updates USING (is_newsroom_owner((select auth.uid()), newsroom_id));
ALTER POLICY "Owners insert updates" ON public.newsroom_updates WITH CHECK (is_newsroom_owner((select auth.uid()), newsroom_id));
ALTER POLICY "Owners update updates" ON public.newsroom_updates USING (is_newsroom_owner((select auth.uid()), newsroom_id)) WITH CHECK (is_newsroom_owner((select auth.uid()), newsroom_id));
ALTER POLICY "Updates are public" ON public.newsroom_updates USING (((is_hidden = false) OR is_newsroom_owner((select auth.uid()), newsroom_id)));
ALTER POLICY "Owners can update their newsroom" ON public.newsrooms USING (is_newsroom_owner((select auth.uid()), id)) WITH CHECK (is_newsroom_owner((select auth.uid()), id));
ALTER POLICY "Users delete own notifications" ON public.notifications USING (((select auth.uid()) = user_id));
ALTER POLICY "Users read own notifications" ON public.notifications USING (((select auth.uid()) = user_id));
ALTER POLICY "Users update own notifications" ON public.notifications USING (((select auth.uid()) = user_id)) WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users can delete their own profile" ON public.profiles USING (((select auth.uid()) = user_id));
ALTER POLICY "Users can insert their own profile" ON public.profiles WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users can update their own profile" ON public.profiles USING (((select auth.uid()) = user_id));
ALTER POLICY "Users can view their own profile" ON public.profiles USING (((select auth.uid()) = user_id));
ALTER POLICY "Public profiles are visible to everyone" ON public.public_profiles USING ((is_public OR ((select auth.uid()) = user_id)));
ALTER POLICY "Users create their own public profile" ON public.public_profiles WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users delete their own public profile" ON public.public_profiles USING (((select auth.uid()) = user_id));
ALTER POLICY "Users update their own public profile" ON public.public_profiles USING (((select auth.uid()) = user_id)) WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Admins read waitlist" ON public.signup_waitlist USING (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Owners delete stories" ON public.stories USING (is_newsroom_owner((select auth.uid()), newsroom_id));
ALTER POLICY "Owners insert stories" ON public.stories WITH CHECK (is_newsroom_owner((select auth.uid()), newsroom_id));
ALTER POLICY "Owners update stories" ON public.stories USING (is_newsroom_owner((select auth.uid()), newsroom_id)) WITH CHECK (is_newsroom_owner((select auth.uid()), newsroom_id));
ALTER POLICY "Users can create their own bookmarks" ON public.user_bookmarks WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users can delete their own bookmarks" ON public.user_bookmarks USING (((select auth.uid()) = user_id));
ALTER POLICY "Users can view their own bookmarks" ON public.user_bookmarks USING (((select auth.uid()) = user_id));
ALTER POLICY "Users can create their own follows" ON public.user_follows WITH CHECK (((select auth.uid()) = user_id));
ALTER POLICY "Users can delete their own follows" ON public.user_follows USING (((select auth.uid()) = user_id));
ALTER POLICY "Users can view their own follows" ON public.user_follows USING (((select auth.uid()) = user_id));
ALTER POLICY "Admins can manage roles" ON public.user_roles USING (has_role((select auth.uid()), 'admin'::app_role)) WITH CHECK (has_role((select auth.uid()), 'admin'::app_role));
ALTER POLICY "Users can view their own roles" ON public.user_roles USING (((select auth.uid()) = user_id));

------------------------------------------------------------------------
-- 4. PERFORMANCE: index foreign keys (faster joins and faster deletes,
--    e.g. when an account is deleted).
------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS feedback_user_id_idx ON public.feedback (user_id);
CREATE INDEX IF NOT EXISTS newsroom_claims_newsroom_id_idx ON public.newsroom_claims (newsroom_id);
CREATE INDEX IF NOT EXISTS newsroom_claims_reviewed_by_idx ON public.newsroom_claims (reviewed_by);
CREATE INDEX IF NOT EXISTS newsroom_claims_user_id_idx ON public.newsroom_claims (user_id);
CREATE INDEX IF NOT EXISTS newsroom_members_user_id_idx ON public.newsroom_members (user_id);
CREATE INDEX IF NOT EXISTS newsroom_submissions_reviewed_by_idx ON public.newsroom_submissions (reviewed_by);
CREATE INDEX IF NOT EXISTS newsroom_submissions_submitted_by_idx ON public.newsroom_submissions (submitted_by);
CREATE INDEX IF NOT EXISTS newsroom_updates_author_id_idx ON public.newsroom_updates (author_id);
CREATE INDEX IF NOT EXISTS newsroom_updates_newsroom_id_idx ON public.newsroom_updates (newsroom_id);
CREATE INDEX IF NOT EXISTS notification_log_story_id_idx ON public.notification_log (story_id);
CREATE INDEX IF NOT EXISTS notification_log_update_id_idx ON public.notification_log (update_id);
CREATE INDEX IF NOT EXISTS notifications_newsroom_id_idx ON public.notifications (newsroom_id);
CREATE INDEX IF NOT EXISTS stories_added_by_idx ON public.stories (added_by);

-- Categories were removed from the site; these indexes are no longer used.
DROP INDEX IF EXISTS public.stories_categories_gin_idx;
DROP INDEX IF EXISTS public.stories_category_idx;
