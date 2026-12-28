ALTER TABLE public.storefronts
  ADD COLUMN IF NOT EXISTS whatsapp_number text,
  ADD COLUMN IF NOT EXISTS notify_rule text NOT NULL DEFAULT 'whatsapp';