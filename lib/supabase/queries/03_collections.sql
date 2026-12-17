-- ===========================================
-- Collection Categories
-- ===========================================

CREATE TABLE public.collection_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar NOT NULL UNIQUE,
  slug varchar NOT NULL UNIQUE,
  sort_order integer NOT NULL UNIQUE,
  is_active boolean NOT NULL DEFAULT true
);

ALTER TABLE public.collection_categories ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.collection_categories TO authenticated;
GRANT ALL ON public.collection_categories TO service_role;

-- ===========================================
-- PUBLIC READ
-- ===========================================

DROP POLICY IF EXISTS "Public can view collection categories"
ON public.collection_categories;

CREATE POLICY "Public can view collection categories"
ON public.collection_categories
FOR SELECT
TO public
USING (
  is_active = true
);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage collection categories"
ON public.collection_categories;

CREATE POLICY "Admins can manage collection categories"
ON public.collection_categories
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



-- ===========================================
-- Collections
-- ===========================================

CREATE TABLE public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid REFERENCES public.collection_categories(id) ON DELETE SET NULL,
  title varchar NOT NULL,
  slug varchar NOT NULL UNIQUE,
  sku_prefix varchar NOT NULL UNIQUE,
  sort_order integer NOT NULL,
  is_active boolean NOT NULL DEFAULT true,

  CONSTRAINT collections_category_id_sort_order_key
    UNIQUE (category_id, sort_order)
);

ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.collections TO authenticated;
GRANT ALL ON public.collections TO service_role;

-- ===========================================
-- PUBLIC READ
-- ===========================================

DROP POLICY IF EXISTS "Public can view collections"
ON public.collections;

CREATE POLICY "Public can view collections"
ON public.collections
FOR SELECT
TO public
USING (
  is_active = true
);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage collections"
ON public.collections;

CREATE POLICY "Admins can manage collections"
ON public.collections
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



-- ===========================================
-- Collection Images
-- ===========================================

CREATE TABLE public.collection_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  image_role varchar NOT NULL DEFAULT 'thumbnail',
  sort_order integer NOT NULL
);

ALTER TABLE public.collection_images ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.collection_images TO authenticated;
GRANT ALL ON public.collection_images TO service_role;

-- ===========================================
-- PUBLIC READ
-- ===========================================

DROP POLICY IF EXISTS "Public can view collection images"
ON public.collection_images;

CREATE POLICY "Public can view collection images"
ON public.collection_images
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.collections
    WHERE collections.id = collection_images.collection_id AND collections.is_active = true
  )
);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage collection images"
ON public.collection_images;

CREATE POLICY "Admins can manage collection images"
ON public.collection_images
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



-- ===========================================
-- Collection Products
-- ===========================================

CREATE TABLE public.collection_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  sku varchar NOT NULL UNIQUE,
  name text NOT NULL,
  slug varchar NOT NULL UNIQUE,
  description text,
  is_active boolean NOT NULL DEFAULT true
);

ALTER TABLE public.collection_products ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.collection_products TO authenticated;
GRANT ALL ON public.collection_products TO service_role;

-- =========================
-- PUBLIC READ
-- =========================

DROP POLICY IF EXISTS "Public can view collection products"
ON public.collection_products;

CREATE POLICY "Public can view collection products"
ON public.collection_products
FOR SELECT
TO public
USING (
  is_active = true
);

-- =========================
-- ADMIN FULL ACCESS
-- =========================

DROP POLICY IF EXISTS "Admins can manage collection products"
ON public.collection_products;

CREATE POLICY "Admins can manage collection products"
ON public.collection_products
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



-- ===========================================
-- Collection Product Images
-- ===========================================

CREATE TABLE public.collection_product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.collection_products(id) ON DELETE CASCADE,
  image_url text NOT NULL,
  image_role varchar NOT NULL DEFAULT 'gallery',
  sort_order integer NOT NULL,

  CONSTRAINT collection_product_images_product_id_sort_order_key UNIQUE (product_id, sort_order)
);

ALTER TABLE public.collection_product_images ENABLE ROW LEVEL SECURITY;

GRANT ALL ON public.collection_product_images TO authenticated;
GRANT ALL ON public.collection_product_images TO service_role;

-- =========================
-- PUBLIC READ
-- =========================

DROP POLICY IF EXISTS "Public can view collection product images"
ON public.collection_product_images;

CREATE POLICY "Public can view collection product images"
ON public.collection_product_images
FOR SELECT
TO public
USING (
  EXISTS (
    SELECT 1
    FROM public.collection_products
    WHERE collection_products.id = collection_product_images.product_id AND collection_products.is_active = true
  )
);

-- =========================
-- ADMIN FULL ACCESS
-- =========================

DROP POLICY IF EXISTS "Admins can manage collection product images"
ON public.collection_product_images;

CREATE POLICY "Admins can manage collection product images"
ON public.collection_product_images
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



-- ===========================================
-- Poster Prices
-- ===========================================

CREATE TABLE public.poster_prices (
  size text PRIMARY KEY CHECK (size IN ('A3', 'A4', 'A5')),
  price numeric(10,2) NOT NULL
);

-- ===========================================
-- Seed Data
-- ===========================================

INSERT INTO public.poster_prices (size, price)
VALUES
  ('A3', 99),
  ('A4', 79),
  ('A5', 49)
ON CONFLICT (size)
DO UPDATE
SET price = EXCLUDED.price;

-- ===========================================
-- Row Level Security
-- ===========================================

ALTER TABLE public.poster_prices ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.poster_prices TO authenticated;
GRANT ALL ON public.poster_prices TO service_role;

-- ===========================================
-- PUBLIC READ
-- ===========================================

DROP POLICY IF EXISTS "Public can view poster prices"
ON public.poster_prices;

CREATE POLICY "Public can view poster prices"
ON public.poster_prices
FOR SELECT
TO public
USING (true);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage poster prices"
ON public.poster_prices;

CREATE POLICY "Admins can manage poster prices"
ON public.poster_prices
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
    WHERE profiles.id = auth.uid()AND profiles.role = 'admin'
  )
);