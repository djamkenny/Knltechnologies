CREATE TABLE public.manager_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date date NOT NULL UNIQUE,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.manager_reports TO authenticated;
GRANT ALL ON public.manager_reports TO service_role;
ALTER TABLE public.manager_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admins read manager_reports" ON public.manager_reports FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE OR REPLACE FUNCTION public.manager_daily_run()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _created int := 0; _n int; _id uuid;
  p record;
BEGIN
  FOR p IN
    SELECT * FROM (VALUES
      ('Create social media posts','content',7,'high',
       E'1. Read the client''s brief and brand colours before starting.\n2. Prepare at least 3 posts with a clear caption and call to action.\n3. Use only the client''s real products, prices and contact details.\n4. Upload the finished posts to this task and move it to review.'),
      ('Reply to customer messages','whatsapp_crm',7,'high',
       E'1. Reply politely within working hours using the client''s tone.\n2. Never promise discounts or delivery dates that are not confirmed.\n3. Record new leads and orders for the client.\n4. Post a daily summary of conversations handled.'),
      ('Update store listings','storefront',14,'medium',
       E'1. Check every listing has a clear photo, name, price and description.\n2. Fix spelling and missing details; do not change prices without approval.\n3. Add new products the client has sent.\n4. Post a short list of what you changed, then move to review.'),
      ('Weekly results report','reporting',7,'medium',
       E'1. Collect this week''s numbers: posts, reach, leads and sales.\n2. Write three short points: what worked, what didn''t, next steps.\n3. Attach screenshots as proof.')
    ) AS t(title, category, every_days, priority, steps)
  LOOP
    INSERT INTO client_project_tasks (partner_id, title, category, status, priority, assignee, due_date, notes)
    SELECT ct.partner_id, p.title, p.category, 'backlog', p.priority, ct.name,
           current_date + LEAST(p.every_days, 7) - 1,
           E'AUTO-ASSIGNED BY KnL MANAGER — goal: grow this client''s sales and reach.\n\nSTANDARD INSTRUCTIONS\n' || p.steps
    FROM (SELECT DISTINCT ON (partner_id) partner_id, name FROM client_team
          WHERE partner_id IS NOT NULL ORDER BY partner_id, created_at) ct
    WHERE NOT EXISTS (
      SELECT 1 FROM client_project_tasks x
      WHERE x.partner_id = ct.partner_id AND x.title = p.title
        AND (x.status <> 'done' OR x.created_at > now() - make_interval(days => p.every_days))
    );
    GET DIAGNOSTICS _n = ROW_COUNT; _created := _created + _n;
  END LOOP;

  INSERT INTO manager_reports (report_date, data)
  SELECT current_date, jsonb_build_object(
    'auto_assigned', _created,
    'open', (SELECT count(*) FROM client_project_tasks WHERE status <> 'done'),
    'overdue', (SELECT count(*) FROM client_project_tasks WHERE status <> 'done' AND due_date < current_date),
    'in_review', (SELECT count(*) FROM client_project_tasks WHERE status = 'review'),
    'done_24h', (SELECT count(*) FROM client_project_tasks WHERE status = 'done' AND updated_at > now() - interval '1 day'),
    'workers', COALESCE((SELECT jsonb_agg(w ORDER BY w->>'name') FROM (
       SELECT jsonb_build_object('name', assignee,
         'open', count(*) FILTER (WHERE status <> 'done'),
         'overdue', count(*) FILTER (WHERE status <> 'done' AND due_date < current_date),
         'done_24h', count(*) FILTER (WHERE status = 'done' AND updated_at > now() - interval '1 day')) w
       FROM client_project_tasks WHERE assignee IS NOT NULL GROUP BY assignee) s), '[]'::jsonb)
  )
  ON CONFLICT (report_date) DO UPDATE SET data = EXCLUDED.data, created_at = now()
  RETURNING id INTO _id;
  RETURN _id;
END $$;
REVOKE ALL ON FUNCTION public.manager_daily_run() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manager_daily_run() TO service_role;

SELECT cron.schedule('knl-manager-daily', '17 6 * * *', $$SELECT public.manager_daily_run();$$);