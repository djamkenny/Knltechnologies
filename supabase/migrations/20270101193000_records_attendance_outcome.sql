ALTER TABLE public.hr_hiring_events
  DROP CONSTRAINT IF EXISTS hr_hiring_events_outcome_check;

ALTER TABLE public.hr_hiring_events
  ADD CONSTRAINT hr_hiring_events_outcome_check
  CHECK (outcome IN ('scheduled', 'attended', 'passed', 'not_suitable', 'hired', 'no_show', 'reschedule'));
