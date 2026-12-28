CREATE POLICY "Service role manages account activations"
ON public.account_activations
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);