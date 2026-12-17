-- ===========================================
-- Hero Slides
-- ===========================================

CREATE TABLE public.hero_slides (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  image_url text NOT NULL,
  is_active boolean DEFAULT true,
  sort_order integer NOT NULL UNIQUE
);

ALTER TABLE public.hero_slides ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.hero_slides TO authenticated;
GRANT ALL ON public.hero_slides TO service_role;

-- ===========================================
-- PUBLIC READ
-- ===========================================

DROP POLICY IF EXISTS "Anyone can view active hero slides"
ON public.hero_slides;

CREATE POLICY "Anyone can view active hero slides"
ON public.hero_slides
FOR SELECT
TO anon, authenticated
USING (
  is_active = true
);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage hero_slides"
ON public.hero_slides;

CREATE POLICY "Admins can manage hero_slides"
ON public.hero_slides
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  )
);