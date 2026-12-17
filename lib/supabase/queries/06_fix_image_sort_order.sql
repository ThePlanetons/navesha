-- ===========================================
-- Fix: product image sort order is unique PER PRODUCT, not across all products
-- ===========================================
-- The live database had UNIQUE (sort_order) on collection_product_images, so
-- once one product used image numbers 1-6, no other product could use them
-- ("That sort order is already in use"). Safe to run more than once.

ALTER TABLE public.collection_product_images
DROP CONSTRAINT IF EXISTS collection_product_images_sort_order_key;

ALTER TABLE public.collection_product_images
DROP CONSTRAINT IF EXISTS collection_product_images_product_id_sort_order_key;

ALTER TABLE public.collection_product_images
ADD CONSTRAINT collection_product_images_product_id_sort_order_key
UNIQUE (product_id, sort_order);

-- ===========================================
-- From 05_mockups.sql (not yet applied): remember which mockup made an image
-- ===========================================

ALTER TABLE public.mockups
ADD COLUMN IF NOT EXISTS poster_area jsonb;

ALTER TABLE public.collection_images
ADD COLUMN IF NOT EXISTS mockup_id uuid
REFERENCES public.mockups(id) ON DELETE SET NULL;

ALTER TABLE public.collection_product_images
ADD COLUMN IF NOT EXISTS mockup_id uuid
REFERENCES public.mockups(id) ON DELETE SET NULL;
