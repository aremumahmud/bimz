CREATE TABLE public.renders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  image_url text NOT NULL,
  approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.renders TO anon;
GRANT SELECT, INSERT, UPDATE ON public.renders TO authenticated;
GRANT ALL ON public.renders TO service_role;
ALTER TABLE public.renders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read renders" ON public.renders FOR SELECT USING (true);
CREATE POLICY "Anyone can add renders" ON public.renders FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can update render approval" ON public.renders FOR UPDATE USING (true) WITH CHECK (true);