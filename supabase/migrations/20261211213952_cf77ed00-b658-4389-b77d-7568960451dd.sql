CREATE POLICY hr_documents_service ON public.hr_documents TO service_role USING(true) WITH CHECK(true);
CREATE POLICY hr_hiring_events_service ON public.hr_hiring_events TO service_role USING(true) WITH CHECK(true);
CREATE POLICY hr_salary_fees_service ON public.hr_salary_fees TO service_role USING(true) WITH CHECK(true);
CREATE POLICY hr_documents_storage_service ON storage.objects TO service_role USING(bucket_id='hr-documents') WITH CHECK(bucket_id='hr-documents');