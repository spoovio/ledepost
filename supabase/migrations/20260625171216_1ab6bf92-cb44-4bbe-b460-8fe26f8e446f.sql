ALTER TABLE public.newsroom_updates ADD COLUMN is_hidden boolean NOT NULL DEFAULT false;
DROP POLICY "Updates are public" ON public.newsroom_updates;
CREATE POLICY "Updates are public" ON public.newsroom_updates FOR SELECT USING (is_hidden = false OR is_newsroom_owner(auth.uid(), newsroom_id));