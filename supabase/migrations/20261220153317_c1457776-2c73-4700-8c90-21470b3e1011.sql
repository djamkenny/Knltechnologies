CREATE TABLE public.hr_plan_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.hr_agencies(partner_id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'GHS',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','paid','failed')),
  method text NOT NULL DEFAULT 'momo' CHECK (method IN ('momo','manual')),
  reference text UNIQUE,
  note text,
  paid_at timestamptz,
  active_until timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status <> 'paid' OR active_until IS NOT NULL)
);
CREATE INDEX hr_plan_payments_partner_idx ON public.hr_plan_payments (partner_id, status, active_until DESC);
GRANT ALL ON public.hr_plan_payments TO service_role;
ALTER TABLE public.hr_plan_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No direct access to agency plan payments" ON public.hr_plan_payments FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);

CREATE TRIGGER hr_plan_payments_updated_at BEFORE UPDATE ON public.hr_plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.trg_notify_hr_plan_paid() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE _name text;
BEGIN
  IF NEW.status = 'paid' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    PERFORM public.notify_hr_owner(NEW.partner_id, 'Monthly plan active',
      'Your agency workspace is active until ' || to_char(NEW.active_until, 'DD Mon YYYY') || '.', '/hr');
    IF NEW.method = 'momo' THEN
      SELECT name INTO _name FROM public.partners WHERE id = NEW.partner_id;
      PERFORM public.notify_admins('HR agency payment received',
        coalesce(_name, 'An agency') || ' paid ' || NEW.currency || ' ' || trim(to_char(NEW.amount, 'FM999999990.00')) || ' for the monthly plan.', '/admin/hr-agencies');
    END IF;
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.trg_notify_hr_plan_paid() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER notify_hr_plan_paid AFTER INSERT OR UPDATE OF status ON public.hr_plan_payments
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_hr_plan_paid();
