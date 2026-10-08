
GRANT INSERT ON public.feedback TO anon;

CREATE POLICY "Anyone can submit feedback"
ON public.feedback FOR INSERT TO anon
WITH CHECK (user_id IS NULL AND length(trim(message)) > 0 AND length(message) <= 2000);
