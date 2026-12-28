ALTER TABLE public.store_services
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'service',
  ADD COLUMN IF NOT EXISTS category text,
  ADD COLUMN IF NOT EXISTS stock integer,
  ADD COLUMN IF NOT EXISTS condition text;

ALTER TABLE public.store_services
  DROP CONSTRAINT IF EXISTS store_services_kind_check;
ALTER TABLE public.store_services
  ADD CONSTRAINT store_services_kind_check CHECK (kind IN ('service','product'));

ALTER TABLE public.store_services
  DROP CONSTRAINT IF EXISTS store_services_condition_check;
ALTER TABLE public.store_services
  ADD CONSTRAINT store_services_condition_check CHECK (condition IS NULL OR condition IN ('new','refurbished','used'));

ALTER TABLE public.store_services
  DROP CONSTRAINT IF EXISTS store_services_stock_check;
ALTER TABLE public.store_services
  ADD CONSTRAINT store_services_stock_check CHECK (stock IS NULL OR stock >= 0);