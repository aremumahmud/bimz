CREATE TABLE public.builds (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  share_code TEXT NOT NULL UNIQUE,
  email TEXT,
  selections JSONB NOT NULL,
  estimate_low INTEGER NOT NULL,
  estimate_high INTEGER NOT NULL,
  image_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.builds TO anon;
GRANT SELECT, INSERT ON public.builds TO authenticated;
GRANT ALL ON public.builds TO service_role;
ALTER TABLE public.builds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can create a build" ON public.builds FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Anyone can read builds by code" ON public.builds FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.consultation_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  build_id UUID REFERENCES public.builds(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  mode TEXT NOT NULL,
  preferred_day TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT INSERT ON public.consultation_requests TO anon;
GRANT INSERT ON public.consultation_requests TO authenticated;
GRANT ALL ON public.consultation_requests TO service_role;
ALTER TABLE public.consultation_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can request a consultation" ON public.consultation_requests FOR INSERT TO anon, authenticated WITH CHECK (true);