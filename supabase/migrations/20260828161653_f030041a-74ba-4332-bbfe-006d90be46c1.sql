CREATE POLICY "store media owner read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "store media owner insert" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "store media owner update" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "store media owner delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'store-media' AND (storage.foldername(name))[1] = auth.uid()::text);