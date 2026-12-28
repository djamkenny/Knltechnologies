ALTER TABLE public.team_pay_hours ADD COLUMN amount_ghs numeric(12,2);
ALTER TABLE public.team_pay_hours ALTER COLUMN hours SET DEFAULT 0;
ALTER TABLE public.team_pay_hours DROP CONSTRAINT team_pay_hours_hours_check;
ALTER TABLE public.team_pay_hours ADD CONSTRAINT team_pay_hours_entry_check CHECK ((amount_ghs IS NULL AND hours > 0 AND hours <= 24) OR (amount_ghs > 0 AND hours = 0));