ALTER TABLE public.store_services
  ADD COLUMN IF NOT EXISTS images text[] NOT NULL DEFAULT '{}'::text[];

UPDATE public.store_services
SET images = ARRAY[image_url]
WHERE image_url IS NOT NULL AND coalesce(array_length(images, 1), 0) = 0;