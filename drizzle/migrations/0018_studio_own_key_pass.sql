ALTER TABLE public.studio_wallets ADD COLUMN IF NOT EXISTS pass_until timestamptz;
CREATE OR REPLACE FUNCTION public.studio_credits_complete_purchase(_id uuid, _ref text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.studio_credit_purchases;
BEGIN
  UPDATE public.studio_credit_purchases SET status = 'paid', completed_at = now(), provider_ref = COALESCE(_ref, provider_ref)
   WHERE id = _id AND status = 'pending' RETURNING * INTO p;
  IF NOT FOUND THEN RETURN false; END IF;
  IF p.pack_id = 'pass_month' THEN
    INSERT INTO public.studio_wallets (user_id, balance, pass_until) VALUES (p.user_id, 0, now() + interval '30 days')
    ON CONFLICT (user_id) DO UPDATE SET pass_until = GREATEST(COALESCE(public.studio_wallets.pass_until, now()), now()) + interval '30 days', updated_at = now();
    INSERT INTO public.studio_credit_ledger (user_id, delta, reason, ref) VALUES (p.user_id, 0, 'Own-key monthly pass (30 days)', p.id::text);
  ELSE
    PERFORM public.studio_credits_add(p.user_id, p.credits, 'Bought ' || p.credits || ' Studio credits', p.id::text);
  END IF;
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.studio_credits_complete_purchase(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.studio_credits_complete_purchase(uuid, text) TO service_role;