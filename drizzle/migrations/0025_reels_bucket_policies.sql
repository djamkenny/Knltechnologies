CREATE POLICY "admins upload reel videos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'reels' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins read reel videos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'reels' AND public.has_role(auth.uid(), 'admin'));

CREATE POLICY "admins delete reel videos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'reels' AND public.has_role(auth.uid(), 'admin'));