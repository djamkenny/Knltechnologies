CREATE TABLE public.credit_wallets (
  partner_id uuid PRIMARY KEY,
  plan_balance integer NOT NULL DEFAULT 0,
  bought_balance integer NOT NULL DEFAULT 0,
  plan_month text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  delta integer NOT NULL,
  reason text NOT NULL,
  ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX credit_ledger_partner_idx ON public.credit_ledger (partner_id, created_at DESC);
CREATE TABLE public.credit_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL,
  requested_by uuid,
  pack_id text NOT NULL,
  credits integer NOT NULL,
  amount numeric NOT NULL,
  currency text NOT NULL DEFAULT 'GHS',
  method text NOT NULL DEFAULT 'paystack',
  status text NOT NULL DEFAULT 'pending',
  payment_ref text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz
);
GRANT SELECT ON public.credit_wallets, public.credit_ledger, public.credit_purchases TO authenticated;
GRANT ALL ON public.credit_wallets, public.credit_ledger, public.credit_purchases TO service_role;
ALTER TABLE public.credit_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own wallet" ON public.credit_wallets FOR SELECT TO authenticated
  USING (partner_id = (SELECT partner_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "own ledger" ON public.credit_ledger FOR SELECT TO authenticated
  USING (partner_id = (SELECT partner_id FROM public.profiles WHERE id = auth.uid()));
CREATE POLICY "own purchases" ON public.credit_purchases FOR SELECT TO authenticated
  USING (partner_id = (SELECT partner_id FROM public.profiles WHERE id = auth.uid()));

-- Monthly plan credits reset each month; bought credits never expire.
CREATE OR REPLACE FUNCTION public.credits_refresh(_partner uuid)
RETURNS public.credit_wallets LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.credit_wallets; m text := to_char(now(), 'YYYY-MM'); allowance int := 0; p record;
BEGIN
  INSERT INTO credit_wallets(partner_id) VALUES (_partner) ON CONFLICT DO NOTHING;
  SELECT * INTO w FROM credit_wallets WHERE partner_id = _partner FOR UPDATE;
  IF w.plan_month IS DISTINCT FROM m THEN
    SELECT plan, plan_price INTO p FROM partners WHERE id = _partner;
    IF coalesce(p.plan_price, 0) > 0 THEN
      allowance := CASE p.plan WHEN 'enterprise' THEN 1500 WHEN 'engine' THEN 300 ELSE 100 END;
    END IF;
    UPDATE credit_wallets SET plan_balance = allowance, plan_month = m, updated_at = now()
      WHERE partner_id = _partner RETURNING * INTO w;
    IF allowance > 0 THEN
      INSERT INTO credit_ledger(partner_id, delta, reason) VALUES (_partner, allowance, 'Monthly plan credits');
    END IF;
  END IF;
  RETURN w;
END $$;

CREATE OR REPLACE FUNCTION public.credits_spend(_partner uuid, _amount int, _reason text, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE w public.credit_wallets; from_plan int;
BEGIN
  w := credits_refresh(_partner);
  IF w.plan_balance + w.bought_balance < _amount THEN RETURN false; END IF;
  from_plan := least(w.plan_balance, _amount);
  UPDATE credit_wallets SET plan_balance = plan_balance - from_plan,
    bought_balance = bought_balance - (_amount - from_plan), updated_at = now() WHERE partner_id = _partner;
  INSERT INTO credit_ledger(partner_id, delta, reason, ref) VALUES (_partner, -_amount, _reason, _ref);
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.credits_add(_partner uuid, _amount int, _reason text, _ref text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM credits_refresh(_partner);
  UPDATE credit_wallets SET bought_balance = bought_balance + _amount, updated_at = now() WHERE partner_id = _partner;
  INSERT INTO credit_ledger(partner_id, delta, reason, ref) VALUES (_partner, _amount, _reason, _ref);
END $$;

-- Idempotent: only a pending purchase can be completed, once.
CREATE OR REPLACE FUNCTION public.credits_complete_purchase(_id uuid, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.credit_purchases;
BEGIN
  UPDATE credit_purchases SET status = 'paid', paid_at = now(), payment_ref = coalesce(_ref, payment_ref)
    WHERE id = _id AND status = 'pending' RETURNING * INTO r;
  IF r.id IS NULL THEN RETURN false; END IF;
  PERFORM credits_add(r.partner_id, r.credits, 'Bought ' || r.credits || ' credits', r.id::text);
  PERFORM notify_partner(r.partner_id, 'Credits added', r.credits || ' credits are now in your wallet.', '/billing');
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.credits_refresh(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credits_spend(uuid,int,text,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credits_add(uuid,int,text,text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.credits_complete_purchase(uuid,text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.credit_purchase_notify()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.method = 'manual' THEN
    PERFORM notify_admins('Credit payment to confirm', NEW.credits || ' credits — ' || NEW.currency || ' ' || NEW.amount, '/admin/credits');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER credit_purchase_notify AFTER INSERT ON public.credit_purchases
  FOR EACH ROW EXECUTE FUNCTION public.credit_purchase_notify();