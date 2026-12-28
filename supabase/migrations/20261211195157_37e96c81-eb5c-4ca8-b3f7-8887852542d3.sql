CREATE TABLE public.hr_addon_purchases (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), partner_id uuid NOT NULL, addon text NOT NULL, amount numeric NOT NULL, currency text NOT NULL DEFAULT 'GHS', status text NOT NULL DEFAULT 'pending', reference text, active_until timestamptz, created_by uuid, created_at timestamptz NOT NULL DEFAULT now(), paid_at timestamptz);
CREATE INDEX hr_addon_purchases_partner ON public.hr_addon_purchases(partner_id, addon);
GRANT ALL ON public.hr_addon_purchases TO service_role;
ALTER TABLE public.hr_addon_purchases ENABLE ROW LEVEL SECURITY;