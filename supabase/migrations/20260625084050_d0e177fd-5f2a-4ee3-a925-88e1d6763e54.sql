
CREATE TABLE public.newsroom_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submitted_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  name text NOT NULL,
  website text NOT NULL,
  contact_email text NOT NULL,
  location text,
  notes text,
  status text NOT NULL DEFAULT 'pending',
  reviewed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.newsroom_submissions TO authenticated;
GRANT ALL ON public.newsroom_submissions TO service_role;

ALTER TABLE public.newsroom_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can submit"
  ON public.newsroom_submissions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = submitted_by);

CREATE POLICY "Submitter can view own"
  ON public.newsroom_submissions FOR SELECT
  TO authenticated
  USING (auth.uid() = submitted_by OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update"
  ON public.newsroom_submissions FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete"
  ON public.newsroom_submissions FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER update_newsroom_submissions_updated_at
  BEFORE UPDATE ON public.newsroom_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
