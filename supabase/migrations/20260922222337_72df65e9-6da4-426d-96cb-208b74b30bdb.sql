DROP POLICY IF EXISTS "Anyone reads active combos" ON public.combos;
CREATE POLICY "Anyone reads active combos" ON public.combos
  FOR SELECT TO anon USING (active);
CREATE POLICY "Signed in reads combos" ON public.combos
  FOR SELECT TO authenticated USING (active OR public.has_role(auth.uid(), 'admin'));