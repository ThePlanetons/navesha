-- =========================
-- Mockups
-- =========================
CREATE TABLE IF NOT EXISTS public.mockups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  image_url text NOT NULL,
  sort_order integer NOT NULL,
  is_active boolean DEFAULT true
);

-- Where the poster sits on the mockup, as fractions (0–1) of the
-- mockup image: { "x": 0.3, "y": 0.2, "width": 0.4, "height": 0.55 }.
-- NULL means "auto": centered, sized from the poster's aspect ratio.
ALTER TABLE public.mockups
ADD COLUMN IF NOT EXISTS poster_area jsonb;

-- Which mockup a generated image was made from, so "Create with Mockup"
-- can show the mockups a collection/product already uses.
ALTER TABLE public.collection_images
ADD COLUMN IF NOT EXISTS mockup_id uuid
REFERENCES public.mockups(id) ON DELETE SET NULL;

ALTER TABLE public.collection_product_images
ADD COLUMN IF NOT EXISTS mockup_id uuid
REFERENCES public.mockups(id) ON DELETE SET NULL;

ALTER TABLE public.mockups ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA PUBLIC TO authenticated;
GRANT USAGE ON SCHEMA PUBLIC TO service_role;

GRANT ALL ON public.mockups TO authenticated;
GRANT ALL ON public.mockups TO service_role;

-- =========================
-- ADMIN FULL ACCESS
-- =========================
DROP POLICY IF EXISTS "Admins can manage mockups"
ON public.mockups;

CREATE POLICY "Admins can manage mockups"
ON public.mockups
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);