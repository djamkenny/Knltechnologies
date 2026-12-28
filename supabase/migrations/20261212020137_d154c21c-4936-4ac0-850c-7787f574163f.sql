ALTER TABLE public.hr_tasks DROP CONSTRAINT hr_tasks_status_check;
ALTER TABLE public.hr_tasks
  ADD CONSTRAINT hr_tasks_status_check
  CHECK (status IN ('todo', 'in_progress', 'submitted', 'approved', 'returned'));