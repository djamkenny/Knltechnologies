CREATE TABLE public.studio_wallets (
  user_id uuid PRIMARY KEY,
  balance integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.studio_wallets TO authenticated;
GRANT ALL ON public.studio_wallets TO service_role;
ALTER TABLE public.studio_wallets ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio wallet" ON public.studio_wallets FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.studio_credit_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  delta integer NOT NULL,
  reason text NOT NULL,
  ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX studio_credit_ledger_user_idx ON public.studio_credit_ledger (user_id, created_at DESC);
GRANT SELECT ON public.studio_credit_ledger TO authenticated;
GRANT ALL ON public.studio_credit_ledger TO service_role;
ALTER TABLE public.studio_credit_ledger ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio ledger" ON public.studio_credit_ledger FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.studio_credit_purchases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email text,
  pack_id text NOT NULL,
  credits integer NOT NULL,
  amount numeric(10,2) NOT NULL,
  currency text NOT NULL DEFAULT 'USD',
  method text NOT NULL DEFAULT 'paystack',
  note text,
  status text NOT NULL DEFAULT 'pending',
  provider_ref text,
  created_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
GRANT SELECT ON public.studio_credit_purchases TO authenticated;
GRANT ALL ON public.studio_credit_purchases TO service_role;
ALTER TABLE public.studio_credit_purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio purchases" ON public.studio_credit_purchases FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE TABLE public.studio_preferences (
  user_id uuid PRIMARY KEY,
  text_provider text NOT NULL DEFAULT 'auto',
  image_provider text NOT NULL DEFAULT 'auto',
  video_provider text NOT NULL DEFAULT 'auto',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.studio_preferences TO authenticated;
GRANT ALL ON public.studio_preferences TO service_role;
ALTER TABLE public.studio_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own studio prefs" ON public.studio_preferences FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.studio_credits_add(_user uuid, _amount integer, _reason text, _ref text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.studio_wallets (user_id, balance) VALUES (_user, GREATEST(_amount, 0))
  ON CONFLICT (user_id) DO UPDATE SET balance = GREATEST(public.studio_wallets.balance + _amount, 0), updated_at = now();
  INSERT INTO public.studio_credit_ledger (user_id, delta, reason, ref) VALUES (_user, _amount, _reason, _ref);
END $$;

CREATE OR REPLACE FUNCTION public.studio_credits_spend(_user uuid, _amount integer, _reason text, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE ok boolean;
BEGIN
  UPDATE public.studio_wallets SET balance = balance - _amount, updated_at = now()
   WHERE user_id = _user AND balance >= _amount;
  ok := FOUND;
  IF ok THEN
    INSERT INTO public.studio_credit_ledger (user_id, delta, reason, ref) VALUES (_user, -_amount, _reason, _ref);
  END IF;
  RETURN ok;
END $$;

CREATE OR REPLACE FUNCTION public.studio_credits_complete_purchase(_id uuid, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.studio_credit_purchases;
BEGIN
  UPDATE public.studio_credit_purchases SET status = 'paid', completed_at = now(), provider_ref = COALESCE(_ref, provider_ref)
   WHERE id = _id AND status = 'pending' RETURNING * INTO p;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM public.studio_credits_add(p.user_id, p.credits, 'Bought ' || p.credits || ' Studio credits', p.id::text);
  RETURN true;
END $$;

REVOKE EXECUTE ON FUNCTION public.studio_credits_add(uuid, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.studio_credits_spend(uuid, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.studio_credits_complete_purchase(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.studio_credits_add(uuid, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.studio_credits_spend(uuid, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.studio_credits_complete_purchase(uuid, text) TO service_role;

CREATE OR REPLACE FUNCTION public.trg_notify_studio_purchase() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.method = 'manual' AND NEW.status = 'pending' THEN
    PERFORM public.notify_admins('Studio credit payment to confirm', COALESCE(NEW.email, 'A Studio user') || ' says they paid $' || NEW.amount || ' for ' || NEW.credits || ' credits', '/admin/studio-testers');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER studio_purchase_notify AFTER INSERT ON public.studio_credit_purchases
  FOR EACH ROW EXECUTE FUNCTION public.trg_notify_studio_purchase();