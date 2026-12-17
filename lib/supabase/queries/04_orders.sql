-- ===========================================
-- Orders
-- ===========================================

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  order_number text NOT NULL UNIQUE,

  customer_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,

  first_name text NOT NULL,
  last_name text,
  email text,
  phone text NOT NULL,

  subtotal numeric(10,2) NOT NULL,
  shipping_amount numeric(10,2) NOT NULL DEFAULT 0,
  total numeric(10,2) NOT NULL,

  status text NOT NULL DEFAULT 'pending'
    CHECK (
      status IN (
        'pending',
        'paid',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
        'failed',
        'refunded'
      )
    ),

  paid_at timestamptz,

  razorpay_order_id text,
  razorpay_payment_id text,

  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;

-- ===========================================
-- CUSTOMER READ
-- ===========================================

DROP POLICY IF EXISTS "Users can view their orders"
ON public.orders;

CREATE POLICY "Users can view their orders"
ON public.orders
FOR SELECT
TO authenticated
USING (
  customer_id = auth.uid()
);

-- ===========================================
-- PUBLIC CREATE
-- ===========================================

DROP POLICY IF EXISTS "Anyone can create orders"
ON public.orders;

CREATE POLICY "Anyone can create orders"
ON public.orders
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- ===========================================
-- PREVENT CUSTOMER UPDATE
-- ===========================================

DROP POLICY IF EXISTS "Users cannot update orders"
ON public.orders;

CREATE POLICY "Users cannot update orders"
ON public.orders
FOR UPDATE
TO authenticated
USING (false);

-- ===========================================
-- PREVENT CUSTOMER DELETE
-- ===========================================

DROP POLICY IF EXISTS "Users cannot delete orders"
ON public.orders;

CREATE POLICY "Users cannot delete orders"
ON public.orders
FOR DELETE
TO authenticated
USING (false);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage orders"
ON public.orders;

CREATE POLICY "Admins can manage orders"
ON public.orders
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
-- Order Items
-- ===========================================

DROP TABLE IF EXISTS public.order_items CASCADE;

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,

  product_sku text NOT NULL,
  product_name text NOT NULL,

  size text NOT NULL,

  price numeric(10,2) NOT NULL,

  quantity integer NOT NULL
);

ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;

-- ===========================================
-- CUSTOMER READ OWN ORDER ITEMS
-- ===========================================

DROP POLICY IF EXISTS "Users can view their order items"
ON public.order_items;

CREATE POLICY "Users can view their order items"
ON public.order_items
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.id = order_items.order_id AND o.customer_id = auth.uid()
  )
);

-- ===========================================
-- ANYONE CAN INSERT ORDER ITEMS
-- ===========================================

DROP POLICY IF EXISTS "Anyone can insert order items"
ON public.order_items;

CREATE POLICY "Anyone can insert order items"
ON public.order_items
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage order items"
ON public.order_items;

CREATE POLICY "Admins can manage order items"
ON public.order_items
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
-- Order Addresses
-- ===========================================

DROP TABLE IF EXISTS public.order_addresses CASCADE;

CREATE TABLE public.order_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,

  address_line_1 text,
  address_line_2 text,
  city text,
  state text,
  postal_code text
);

ALTER TABLE public.order_addresses ENABLE ROW LEVEL SECURITY;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;

GRANT ALL ON public.order_addresses TO authenticated;
GRANT ALL ON public.order_addresses TO service_role;

-- ===========================================
-- CUSTOMER READ OWN ORDER ADDRESSES
-- ===========================================

DROP POLICY IF EXISTS "Users can view their order addresses"
ON public.order_addresses;

CREATE POLICY "Users can view their order addresses"
ON public.order_addresses
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.orders o
    WHERE o.id = order_addresses.order_id AND o.customer_id = auth.uid()
  )
);

-- ===========================================
-- ANYONE CAN INSERT ORDER ADDRESSES
-- ===========================================

DROP POLICY IF EXISTS "Anyone can insert order addresses"
ON public.order_addresses;

CREATE POLICY "Anyone can insert order addresses"
ON public.order_addresses
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- ===========================================
-- ADMIN FULL ACCESS
-- ===========================================

DROP POLICY IF EXISTS "Admins can manage order addresses"
ON public.order_addresses;

CREATE POLICY "Admins can manage order addresses"
ON public.order_addresses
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