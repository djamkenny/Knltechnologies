ALTER TABLE public.hr_tasks
  ADD COLUMN IF NOT EXISTS entity_type text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS entity_id uuid,
  ADD COLUMN IF NOT EXISTS record_label text,
  ADD COLUMN IF NOT EXISTS progress_note text,
  ADD COLUMN IF NOT EXISTS progress_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS started_at timestamp with time zone;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hr_tasks_entity_type_check') THEN
    ALTER TABLE public.hr_tasks
      ADD CONSTRAINT hr_tasks_entity_type_check
      CHECK (entity_type IN ('general', 'candidates', 'clients', 'jobs', 'employees', 'forms', 'documents'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'hr_tasks_entity_link_check') THEN
    ALTER TABLE public.hr_tasks
      ADD CONSTRAINT hr_tasks_entity_link_check
      CHECK ((entity_type = 'general' AND entity_id IS NULL) OR (entity_type <> 'general' AND entity_id IS NOT NULL));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS hr_tasks_record_idx ON public.hr_tasks (partner_id, entity_type, entity_id);
CREATE INDEX IF NOT EXISTS hr_tasks_member_status_idx ON public.hr_tasks (member_id, status);