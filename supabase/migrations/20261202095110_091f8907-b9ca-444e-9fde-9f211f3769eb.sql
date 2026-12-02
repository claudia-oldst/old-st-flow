-- Global ticket labels -------------------------------------------------------
CREATE TABLE public.labels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  color text NOT NULL DEFAULT '#60A5FA',
  created_by uuid DEFAULT public.current_team_member_id() REFERENCES public.team_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX labels_name_lower_key ON public.labels (lower(btrim(name)));
CREATE INDEX labels_created_by_idx ON public.labels (created_by);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.labels TO authenticated;
GRANT ALL ON public.labels TO service_role;
ALTER TABLE public.labels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "labels: signed-in users can view" ON public.labels
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "labels: team members can create" ON public.labels
  FOR INSERT TO authenticated
  WITH CHECK (public.current_team_member_id() IS NOT NULL AND created_by = public.current_team_member_id());
CREATE POLICY "labels: PM/BA can edit" ON public.labels
  FOR UPDATE TO authenticated USING (public.current_is_pmba()) WITH CHECK (public.current_is_pmba());
CREATE POLICY "labels: PM/BA can delete" ON public.labels
  FOR DELETE TO authenticated USING (public.current_is_pmba());

-- Tidy names (no leading #, single spaces, max 40) and require #RRGGBB colours.
CREATE OR REPLACE FUNCTION public.validate_label()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.name := regexp_replace(btrim(regexp_replace(btrim(coalesce(NEW.name, '')), '^#+', '')), '\s+', ' ', 'g');
  IF NEW.name = '' THEN RAISE EXCEPTION 'Label name is required'; END IF;
  IF length(NEW.name) > 40 THEN RAISE EXCEPTION 'Label names can be at most 40 characters'; END IF;
  IF NEW.color IS NULL OR NEW.color !~ '^#[0-9A-Fa-f]{6}$' THEN
    RAISE EXCEPTION 'Label colour must look like #3B82F6';
  END IF;
  NEW.color := upper(NEW.color);
  IF TG_OP = 'UPDATE' THEN
    NEW.created_by := OLD.created_by;
    NEW.created_at := OLD.created_at;
    NEW.updated_at := now();
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER labels_validate BEFORE INSERT OR UPDATE ON public.labels
  FOR EACH ROW EXECUTE FUNCTION public.validate_label();

-- Ticket <-> label links -----------------------------------------------------
CREATE TABLE public.ticket_labels (
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  label_id uuid NOT NULL REFERENCES public.labels(id) ON DELETE CASCADE,
  created_by uuid DEFAULT public.current_team_member_id() REFERENCES public.team_members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (ticket_id, label_id)
);
CREATE INDEX ticket_labels_label_id_idx ON public.ticket_labels (label_id);
CREATE INDEX ticket_labels_created_by_idx ON public.ticket_labels (created_by);

GRANT SELECT, INSERT, DELETE ON public.ticket_labels TO authenticated;
GRANT ALL ON public.ticket_labels TO service_role;
ALTER TABLE public.ticket_labels ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ticket_labels: view with ticket access" ON public.ticket_labels
  FOR SELECT TO authenticated USING (public.current_can_access_ticket(ticket_id));
CREATE POLICY "ticket_labels: add with ticket access" ON public.ticket_labels
  FOR INSERT TO authenticated WITH CHECK (public.current_can_access_ticket(ticket_id));
CREATE POLICY "ticket_labels: remove with ticket access" ON public.ticket_labels
  FOR DELETE TO authenticated USING (public.current_can_access_ticket(ticket_id));

-- Live updates for lists and the Admin tab.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'labels') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.labels;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'ticket_labels') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.ticket_labels;
    END IF;
  END IF;
END $$;

-- Which projects use each label (Admin warning). PM/BA only.
CREATE OR REPLACE FUNCTION public.get_label_usage()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN NOT public.current_is_pmba() THEN '[]'::jsonb ELSE COALESCE((
    SELECT jsonb_agg(jsonb_build_object('label_id', u.label_id, 'ticket_count', u.ticket_count, 'projects', u.projects))
    FROM (
      SELECT pl.label_id, sum(pl.n)::int AS ticket_count,
        jsonb_agg(jsonb_build_object('id', pl.project_id, 'name', pl.name, 'acronym', pl.acronym, 'ticket_count', pl.n)
          ORDER BY pl.name) AS projects
      FROM (
        SELECT tl.label_id, p.id AS project_id, p.name, p.acronym, count(*)::int AS n
        FROM public.ticket_labels tl
        JOIN public.tickets t ON t.id = tl.ticket_id
        JOIN public.projects p ON p.id = t.project_id
        GROUP BY tl.label_id, p.id, p.name, p.acronym
      ) pl
      GROUP BY pl.label_id
    ) u
  ), '[]'::jsonb) END
$$;
REVOKE EXECUTE ON FUNCTION public.get_label_usage() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_label_usage() TO authenticated, service_role;

-- Project archive / restore / purge include label links ----------------------
CREATE OR REPLACE FUNCTION public.purge_project_children(_project_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE counts jsonb; ticket_ids uuid[]; sprint_ids uuid[];
BEGIN
  SELECT array_agg(id) INTO ticket_ids FROM public.tickets WHERE project_id = _project_id;
  SELECT array_agg(id) INTO sprint_ids FROM public.sprints WHERE project_id = _project_id;
  WITH
    del_logs AS (DELETE FROM public.time_logs WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_changes AS (DELETE FROM public.ticket_estimate_changes WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_comments AS (DELETE FROM public.ticket_comments WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_assignees AS (DELETE FROM public.ticket_assignees WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_labels AS (DELETE FROM public.ticket_labels WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_active_tt AS (DELETE FROM public.active_timer_tickets WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_active_t AS (DELETE FROM public.active_timers WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_summaries AS (DELETE FROM public.project_epic_summaries WHERE project_id = _project_id RETURNING 1),
    del_discounts AS (DELETE FROM public.epic_discounts WHERE project_id = _project_id RETURNING 1),
    del_sprint_tk AS (DELETE FROM public.sprint_tickets WHERE sprint_id = ANY(sprint_ids) RETURNING 1),
    del_sprint_cap AS (DELETE FROM public.sprint_capacities WHERE sprint_id = ANY(sprint_ids) RETURNING 1),
    clear_planned AS (UPDATE public.tickets SET planned_sprint_fe_id = NULL, planned_sprint_be_id = NULL
                        WHERE project_id = _project_id
                          AND (planned_sprint_fe_id IS NOT NULL OR planned_sprint_be_id IS NOT NULL) RETURNING 1),
    del_sprints AS (DELETE FROM public.sprints WHERE project_id = _project_id RETURNING 1),
    del_tickets AS (DELETE FROM public.tickets WHERE project_id = _project_id RETURNING 1),
    del_epics AS (DELETE FROM public.project_epics WHERE project_id = _project_id RETURNING 1),
    del_prefs AS (DELETE FROM public.project_notification_prefs WHERE project_id = _project_id RETURNING 1),
    del_favs AS (DELETE FROM public.project_favorites WHERE project_id = _project_id RETURNING 1),
    del_members AS (DELETE FROM public.project_members WHERE project_id = _project_id RETURNING 1)
  SELECT jsonb_build_object(
    'time_logs', (SELECT count(*) FROM del_logs),
    'ticket_estimate_changes', (SELECT count(*) FROM del_changes),
    'ticket_comments', (SELECT count(*) FROM del_comments),
    'ticket_assignees', (SELECT count(*) FROM del_assignees),
    'ticket_labels', (SELECT count(*) FROM del_labels),
    'active_timer_tickets', (SELECT count(*) FROM del_active_tt),
    'active_timers', (SELECT count(*) FROM del_active_t),
    'project_epic_summaries', (SELECT count(*) FROM del_summaries),
    'epic_discounts', (SELECT count(*) FROM del_discounts),
    'sprint_tickets', (SELECT count(*) FROM del_sprint_tk),
    'sprint_capacities', (SELECT count(*) FROM del_sprint_cap),
    'sprints', (SELECT count(*) FROM del_sprints),
    'tickets', (SELECT count(*) FROM del_tickets),
    'project_epics', (SELECT count(*) FROM del_epics),
    'project_notification_prefs', (SELECT count(*) FROM del_prefs),
    'project_favorites', (SELECT count(*) FROM del_favs),
    'project_members', (SELECT count(*) FROM del_members)
  ) INTO counts;
  RETURN counts;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_project_archive_payload(_project_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'version', 4,
    'project', (SELECT to_jsonb(p) FROM public.projects p WHERE p.id = _project_id),
    'project_members', COALESCE((SELECT jsonb_agg(to_jsonb(pm)) FROM public.project_members pm WHERE pm.project_id = _project_id), '[]'::jsonb),
    'project_notification_prefs', COALESCE((SELECT jsonb_agg(to_jsonb(np)) FROM public.project_notification_prefs np WHERE np.project_id = _project_id), '[]'::jsonb),
    'project_favorites', COALESCE((SELECT jsonb_agg(to_jsonb(f)) FROM public.project_favorites f WHERE f.project_id = _project_id), '[]'::jsonb),
    'project_epics', COALESCE((SELECT jsonb_agg(to_jsonb(e)) FROM public.project_epics e WHERE e.project_id = _project_id), '[]'::jsonb),
    'project_epic_summaries', COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM public.project_epic_summaries s WHERE s.project_id = _project_id), '[]'::jsonb),
    'epic_discounts', COALESCE((SELECT jsonb_agg(to_jsonb(d)) FROM public.epic_discounts d WHERE d.project_id = _project_id), '[]'::jsonb),
    'tickets', COALESCE((SELECT jsonb_agg(to_jsonb(t)) FROM public.tickets t WHERE t.project_id = _project_id), '[]'::jsonb),
    'ticket_assignees', COALESCE((SELECT jsonb_agg(to_jsonb(a)) FROM public.ticket_assignees a WHERE a.ticket_id IN (SELECT id FROM public.tickets WHERE project_id = _project_id)), '[]'::jsonb),
    'ticket_labels', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'ticket_id', tl.ticket_id, 'label_id', tl.label_id, 'created_by', tl.created_by, 'created_at', tl.created_at,
        'label_name', l.name, 'label_color', l.color))
      FROM public.ticket_labels tl JOIN public.labels l ON l.id = tl.label_id
      WHERE tl.ticket_id IN (SELECT id FROM public.tickets WHERE project_id = _project_id)), '[]'::jsonb),
    'ticket_comments', COALESCE((SELECT jsonb_agg(to_jsonb(c)) FROM public.ticket_comments c WHERE c.ticket_id IN (SELECT id FROM public.tickets WHERE project_id = _project_id)), '[]'::jsonb),
    'ticket_estimate_changes', COALESCE((SELECT jsonb_agg(to_jsonb(ec)) FROM public.ticket_estimate_changes ec WHERE ec.ticket_id IN (SELECT id FROM public.tickets WHERE project_id = _project_id)), '[]'::jsonb),
    'time_logs', COALESCE((SELECT jsonb_agg(to_jsonb(tl)) FROM public.time_logs tl WHERE tl.ticket_id IN (SELECT id FROM public.tickets WHERE project_id = _project_id)), '[]'::jsonb),
    'sprints', COALESCE((SELECT jsonb_agg(to_jsonb(sp)) FROM public.sprints sp WHERE sp.project_id = _project_id), '[]'::jsonb),
    'sprint_capacities', COALESCE((SELECT jsonb_agg(to_jsonb(sc)) FROM public.sprint_capacities sc WHERE sc.sprint_id IN (SELECT id FROM public.sprints WHERE project_id = _project_id)), '[]'::jsonb),
    'sprint_tickets', COALESCE((SELECT jsonb_agg(to_jsonb(st)) FROM public.sprint_tickets st WHERE st.sprint_id IN (SELECT id FROM public.sprints WHERE project_id = _project_id)), '[]'::jsonb)
  ) INTO result;
  RETURN result;
END;
$function$;

CREATE OR REPLACE FUNCTION public.rehydrate_project(_project_id uuid, _payload jsonb, _member_map jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  proj jsonb;
  skipped_commitments int := 0;
BEGIN
  proj := _payload->'project';
  IF proj IS NULL OR (proj->>'id')::uuid <> _project_id THEN
    RAISE EXCEPTION 'Payload project id does not match';
  END IF;

  PERFORM set_config('app.allow_unarchive', 'on', true);

  UPDATE public.projects SET
    name = proj->>'name',
    acronym = proj->>'acronym',
    client_name = proj->>'client_name',
    rate_per_hour = COALESCE((proj->>'rate_per_hour')::numeric, 0),
    start_date = NULLIF(proj->>'start_date','')::date,
    links = COALESCE(proj->'links', '[]'::jsonb),
    client_portal_hash = NULLIF(proj->>'client_portal_hash',''),
    client_portal_hash_sha = COALESCE(NULLIF(proj->>'client_portal_hash_sha',''), client_portal_hash_sha),
    client_portal_versions = CASE WHEN jsonb_typeof(proj->'client_portal_versions') = 'array'
      THEN ARRAY(SELECT jsonb_array_elements_text(proj->'client_portal_versions')) ELSE client_portal_versions END,
    client_visibility_cutoff = NULLIF(proj->>'client_visibility_cutoff','')::timestamptz,
    client_summary_published = proj->>'client_summary_published',
    client_summary_draft = proj->>'client_summary_draft',
    client_summary_updated_at = NULLIF(proj->>'client_summary_updated_at','')::timestamptz,
    github_repo_url = COALESCE(proj->>'github_repo_url', github_repo_url),
    github_owner = COALESCE(proj->>'github_owner', github_owner),
    github_repo = COALESCE(proj->>'github_repo', github_repo),
    slack_channel_id = COALESCE(proj->>'slack_channel_id', slack_channel_id),
    lifecycle_status = COALESCE(NULLIF(proj->>'lifecycle_status','')::project_lifecycle_status, lifecycle_status),
    development_start_date = COALESCE(NULLIF(proj->>'development_start_date','')::date, development_start_date),
    handover_date = COALESCE(NULLIF(proj->>'handover_date','')::date, handover_date),
    closing_window_date = COALESCE(NULLIF(proj->>'closing_window_date','')::date, closing_window_date),
    pause_date = COALESCE(NULLIF(proj->>'pause_date','')::date, pause_date),
    pause_reason = COALESCE(proj->>'pause_reason', pause_reason),
    closed_date = COALESCE(NULLIF(proj->>'closed_date','')::date, closed_date),
    closed_reason = COALESCE(proj->>'closed_reason', closed_reason),
    is_archived = false,
    archived_at = NULL,
    vault_storage_path = NULL,
    vault_checksum = NULL,
    vault_row_counts = NULL,
    cached_total_hours = 0,
    cached_total_cost = 0
  WHERE id = _project_id;

  INSERT INTO public.project_members (project_id, user_id, role, created_at)
  SELECT (r->>'project_id')::uuid,
    COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid),
    (r->>'role')::project_role,
    COALESCE((r->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(_payload->'project_members') r;

  INSERT INTO public.project_notification_prefs (project_id, user_id, slack_enabled, created_at, updated_at)
  SELECT _project_id,
    COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid),
    COALESCE((r->>'slack_enabled')::boolean, true),
    COALESCE((r->>'created_at')::timestamptz, now()),
    COALESCE((r->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(_payload->'project_notification_prefs', '[]'::jsonb)) r
  WHERE EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.id = COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid))
  ON CONFLICT DO NOTHING;

  INSERT INTO public.project_favorites (user_id, project_id, created_at)
  SELECT COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid), _project_id,
    COALESCE((r->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(_payload->'project_favorites', '[]'::jsonb)) r
  WHERE EXISTS (SELECT 1 FROM public.team_members tm WHERE tm.id = COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid))
  ON CONFLICT DO NOTHING;

  INSERT INTO public.project_epics (id, project_id, epic_name, created_at)
  SELECT (r->>'id')::bigint, (r->>'project_id')::uuid, r->>'epic_name',
    COALESCE((r->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(_payload->'project_epics') r;

  -- The insert trigger appends order; put the archived order back.
  UPDATE public.project_epics e SET order_index = (r->>'order_index')::int
  FROM jsonb_array_elements(_payload->'project_epics') r
  WHERE e.id = (r->>'id')::bigint AND r ? 'order_index' AND NULLIF(r->>'order_index','') IS NOT NULL;

  PERFORM setval(pg_get_serial_sequence('public.project_epics','id'),
    GREATEST((SELECT COALESCE(MAX(id), 1) FROM public.project_epics), 1));

  INSERT INTO public.sprints (id, project_id, sprint_number, name, start_date, end_date, created_at, updated_at)
  SELECT (r->>'id')::uuid, (r->>'project_id')::uuid, (r->>'sprint_number')::int, r->>'name',
    (r->>'start_date')::date, (r->>'end_date')::date,
    COALESCE((r->>'created_at')::timestamptz, now()), COALESCE((r->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(_payload->'sprints', '[]'::jsonb)) r;

  -- Non-bug tickets first so parents exist, then children in sub-number order.
  INSERT INTO public.tickets (
    id, project_id, ticket_number, formatted_id, title, ticket_type,
    status_id, fe_status, be_status, project_status_override,
    epic_id, version,
    original_fe_estimate, original_be_estimate, original_project_estimate,
    current_fe_estimate, current_be_estimate, current_project_estimate,
    actual_frontend_hours, actual_backend_hours, actual_project_hours,
    acceptance_criteria, position,
    cr_approval, cr_decided_at, cr_decided_by,
    parent_ticket_id,
    planned_sprint_fe_id, planned_sprint_be_id,
    github_issue_number, github_issue_node_id,
    external_source, external_ref,
    created_at, updated_at
  )
  SELECT
    (r->>'id')::uuid, (r->>'project_id')::uuid, (r->>'ticket_number')::int, r->>'formatted_id', r->>'title',
    (r->>'ticket_type')::ticket_type,
    NULLIF(r->>'status_id','')::uuid,
    NULLIF(r->>'fe_status','')::discipline_status,
    NULLIF(r->>'be_status','')::discipline_status,
    COALESCE((r->>'project_status_override')::boolean, false),
    NULLIF(r->>'epic_id','')::bigint, r->>'version',
    COALESCE((r->>'original_fe_estimate')::numeric, 0),
    COALESCE((r->>'original_be_estimate')::numeric, 0),
    COALESCE((r->>'original_project_estimate')::numeric, 0),
    COALESCE((r->>'current_fe_estimate')::numeric, 0),
    COALESCE((r->>'current_be_estimate')::numeric, 0),
    COALESCE((r->>'current_project_estimate')::numeric, 0),
    0, 0, 0,
    r->>'acceptance_criteria',
    COALESCE((r->>'position')::int, 0),
    COALESCE(r->>'cr_approval', 'pending'),
    NULLIF(r->>'cr_decided_at','')::timestamptz,
    COALESCE((_member_map->>(r->>'cr_decided_by'))::uuid, NULLIF(r->>'cr_decided_by','')::uuid),
    NULLIF(r->>'parent_ticket_id','')::uuid,
    NULLIF(r->>'planned_sprint_fe_id','')::uuid,
    NULLIF(r->>'planned_sprint_be_id','')::uuid,
    NULLIF(r->>'github_issue_number','')::int,
    NULLIF(r->>'github_issue_node_id',''),
    NULLIF(r->>'external_source',''),
    NULLIF(r->>'external_ref',''),
    COALESCE((r->>'created_at')::timestamptz, now()),
    COALESCE((r->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(_payload->'tickets') r
  ORDER BY (NULLIF(r->>'parent_ticket_id','') IS NOT NULL),
           COALESCE((r->>'bug_sub_number')::int, 0),
           (r->>'created_at')::timestamptz,
           CASE WHEN r->>'ticket_type' = 'Feedback' THEN -(r->>'ticket_number')::int ELSE 0 END;

  INSERT INTO public.ticket_assignees (ticket_id, user_id, slot, created_at)
  SELECT (r->>'ticket_id')::uuid,
    COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid),
    (r->>'slot')::assignee_slot,
    COALESCE((r->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(_payload->'ticket_assignees') r;

  -- Assignment triggers may have reset dev statuses; put archived values back.
  UPDATE public.tickets t SET
    fe_status = NULLIF(r->>'fe_status','')::discipline_status,
    be_status = NULLIF(r->>'be_status','')::discipline_status
  FROM jsonb_array_elements(_payload->'tickets') r
  WHERE t.id = (r->>'id')::uuid
    AND (t.fe_status IS DISTINCT FROM NULLIF(r->>'fe_status','')::discipline_status
      OR t.be_status IS DISTINCT FROM NULLIF(r->>'be_status','')::discipline_status);

  INSERT INTO public.ticket_comments (id, ticket_id, user_id, parent_id, body, attachments, created_at, edited_at)
  SELECT (r->>'id')::uuid, (r->>'ticket_id')::uuid,
    COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid),
    NULLIF(r->>'parent_id','')::uuid,
    COALESCE(r->>'body',''), COALESCE(r->'attachments', '[]'::jsonb),
    COALESCE((r->>'created_at')::timestamptz, now()), NULLIF(r->>'edited_at','')::timestamptz
  FROM jsonb_array_elements(_payload->'ticket_comments') r
  ORDER BY (NULLIF(r->>'parent_id','') IS NOT NULL), (r->>'created_at')::timestamptz;

  INSERT INTO public.ticket_estimate_changes (
    id, ticket_id, user_id, discipline, previous_hours, new_hours,
    reason, status, decided_by, decided_at, created_at, notified_at
  )
  SELECT (r->>'id')::uuid, (r->>'ticket_id')::uuid,
    COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid),
    (r->>'discipline')::assignee_slot,
    (r->>'previous_hours')::numeric, (r->>'new_hours')::numeric,
    r->>'reason', COALESCE(r->>'status','approved'),
    COALESCE((_member_map->>(r->>'decided_by'))::uuid, NULLIF(r->>'decided_by','')::uuid),
    NULLIF(r->>'decided_at','')::timestamptz,
    COALESCE((r->>'created_at')::timestamptz, now()),
    NULLIF(r->>'notified_at','')::timestamptz
  FROM jsonb_array_elements(_payload->'ticket_estimate_changes') r;

  INSERT INTO public.time_logs (id, ticket_id, user_id, discipline, hours, note, source, logged_at, created_at, logged_tz_offset, logged_tz)
  SELECT (r->>'id')::uuid, (r->>'ticket_id')::uuid,
    COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid),
    (r->>'discipline')::log_discipline, (r->>'hours')::numeric, r->>'note',
    COALESCE((r->>'source')::log_source, 'manual'::log_source),
    COALESCE((r->>'logged_at')::timestamptz, now()),
    COALESCE((r->>'created_at')::timestamptz, now()),
    NULLIF(r->>'logged_tz_offset','')::int,
    NULLIF(r->>'logged_tz','')
  FROM jsonb_array_elements(_payload->'time_logs') r;

  INSERT INTO public.project_epic_summaries (id, project_id, epic_id, ai_draft, pmba_text, included, delta_hours, created_at, updated_at)
  SELECT (r->>'id')::uuid, (r->>'project_id')::uuid, (r->>'epic_id')::bigint, r->>'ai_draft', r->>'pmba_text',
    COALESCE((r->>'included')::boolean, true), COALESCE((r->>'delta_hours')::numeric, 0),
    COALESCE((r->>'created_at')::timestamptz, now()), COALESCE((r->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(_payload->'project_epic_summaries') r;

  INSERT INTO public.epic_discounts (id, project_id, epic_id, discipline, hours, reason, created_by, created_at, updated_at, applied_at)
  SELECT (r->>'id')::uuid, (r->>'project_id')::uuid, (r->>'epic_id')::bigint,
    (r->>'discipline')::assignee_slot, (r->>'hours')::numeric, r->>'reason',
    COALESCE((_member_map->>(r->>'created_by'))::uuid, NULLIF(r->>'created_by','')::uuid),
    COALESCE((r->>'created_at')::timestamptz, now()),
    COALESCE((r->>'updated_at')::timestamptz, now()),
    COALESCE(NULLIF(r->>'applied_at','')::timestamptz, (r->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(_payload->'epic_discounts', '[]'::jsonb)) r;

  INSERT INTO public.sprint_capacities (id, sprint_id, user_id, discipline, hours, created_at, updated_at)
  SELECT (r->>'id')::uuid, (r->>'sprint_id')::uuid,
    COALESCE((_member_map->>(r->>'user_id'))::uuid, (r->>'user_id')::uuid),
    (r->>'discipline')::assignee_slot, COALESCE((r->>'hours')::numeric, 0),
    COALESCE((r->>'created_at')::timestamptz, now()), COALESCE((r->>'updated_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(_payload->'sprint_capacities', '[]'::jsonb)) r;

  -- Older archives lack the FE/BE side: infer it from the ticket's planned sprint, else skip.
  WITH src AS (
    SELECT r,
      COALESCE(NULLIF(r->>'discipline',''),
        (SELECT CASE WHEN t->>'planned_sprint_fe_id' = r->>'sprint_id' THEN 'FE'
                     WHEN t->>'planned_sprint_be_id' = r->>'sprint_id' THEN 'BE' END
         FROM jsonb_array_elements(_payload->'tickets') t WHERE t->>'id' = r->>'ticket_id' LIMIT 1)) AS disc
    FROM jsonb_array_elements(COALESCE(_payload->'sprint_tickets', '[]'::jsonb)) r
  ), ins AS (
    INSERT INTO public.sprint_tickets (id, sprint_id, ticket_id, assigned_user_id, discipline, unplanned, created_at, updated_at)
    SELECT (r->>'id')::uuid, (r->>'sprint_id')::uuid, (r->>'ticket_id')::uuid,
      COALESCE((_member_map->>(r->>'assigned_user_id'))::uuid, NULLIF(r->>'assigned_user_id','')::uuid),
      disc, COALESCE((r->>'unplanned')::boolean, false),
      COALESCE((r->>'created_at')::timestamptz, now()), COALESCE((r->>'updated_at')::timestamptz, now())
    FROM src WHERE disc IS NOT NULL
    ON CONFLICT DO NOTHING
    RETURNING 1
  )
  SELECT (SELECT count(*) FROM src) - (SELECT count(*) FROM ins) INTO skipped_commitments;

  -- Labels are global: recreate any deleted since archiving, then link them by id or name.
  INSERT INTO public.labels (id, name, color)
  SELECT DISTINCT ON (r->>'label_id') (r->>'label_id')::uuid, r->>'label_name',
    COALESCE(NULLIF(r->>'label_color',''), '#60A5FA')
  FROM jsonb_array_elements(COALESCE(_payload->'ticket_labels', '[]'::jsonb)) r
  WHERE NULLIF(btrim(r->>'label_name'),'') IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM public.labels l WHERE l.id = (r->>'label_id')::uuid)
  ON CONFLICT DO NOTHING;

  INSERT INTO public.ticket_labels (ticket_id, label_id, created_by, created_at)
  SELECT x.ticket_id, x.label_id, x.created_by, x.created_at
  FROM (
    SELECT (r->>'ticket_id')::uuid AS ticket_id,
      COALESCE(
        (SELECT l.id FROM public.labels l WHERE l.id = (r->>'label_id')::uuid),
        (SELECT l.id FROM public.labels l
          WHERE lower(btrim(l.name)) = lower(btrim(regexp_replace(btrim(coalesce(r->>'label_name','')), '^#+', ''))))
      ) AS label_id,
      (SELECT tm.id FROM public.team_members tm
        WHERE tm.id = COALESCE((_member_map->>(r->>'created_by'))::uuid, NULLIF(r->>'created_by','')::uuid)) AS created_by,
      COALESCE((r->>'created_at')::timestamptz, now()) AS created_at
    FROM jsonb_array_elements(COALESCE(_payload->'ticket_labels', '[]'::jsonb)) r
  ) x
  WHERE x.label_id IS NOT NULL
    AND EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = x.ticket_id)
  ON CONFLICT DO NOTHING;

  PERFORM set_config('app.allow_unarchive', 'off', true);

  RETURN jsonb_build_object('ok', true, 'skipped_sprint_commitments', skipped_commitments);
END;
$function$;

-- Ticket list: label ids, label filter, and server-side 0hrs estimate / acceptance filters
CREATE OR REPLACE FUNCTION public.list_project_tickets(_project_id uuid, _filters jsonb DEFAULT '{}'::jsonb, _search text DEFAULT NULL::text, _sort_col text DEFAULT 'position'::text, _sort_dir text DEFAULT 'asc'::text, _page integer DEFAULT 1, _page_size integer DEFAULT 400)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _offset int;
  _limit int;
  _sort text;
  _dir text;
  _types text[];
  _status_ids uuid[];
  _status_none boolean;
  _epic_ids bigint[];
  _epic_none boolean;
  _versions text[];
  _version_none boolean;
  _fe_statuses text[];
  _be_statuses text[];
  _assignee_ids uuid[];
  _assignee_unassigned boolean;
  _filter_mine_user uuid;
  _health text[];
  _label_ids uuid[];
  _label_none boolean;
  _q text;
BEGIN
  IF NOT (public.current_is_pmba() OR public.current_is_project_member(_project_id)) THEN
    RETURN jsonb_build_object('total', 0, 'rows', '[]'::jsonb);
  END IF;
  _limit := GREATEST(1, LEAST(_page_size, 1000));
  _offset := GREATEST(0, (_page - 1)) * _limit;

  _sort := lower(coalesce(_sort_col, 'position'));
  IF _sort NOT IN (
    'position','ticket_number','created_at','updated_at',
    'current_fe_estimate','current_be_estimate','current_project_estimate',
    'actual_frontend_hours','actual_backend_hours','actual_project_hours',
    'title','formatted_id'
  ) THEN
    _sort := 'position';
  END IF;
  _dir := lower(coalesce(_sort_dir, 'asc'));
  IF _dir NOT IN ('asc','desc') THEN _dir := 'asc'; END IF;

  _types := CASE WHEN jsonb_typeof(_filters->'types') = 'array'
    THEN ARRAY(SELECT jsonb_array_elements_text(_filters->'types')) END;

  IF jsonb_typeof(_filters->'statusIds') = 'array' THEN
    _status_none := (_filters->'statusIds') ? '_none';
    _status_ids := ARRAY(
      SELECT v::uuid FROM jsonb_array_elements_text(_filters->'statusIds') v
      WHERE v <> '_none'
    );
  END IF;

  IF jsonb_typeof(_filters->'epicIds') = 'array' THEN
    _epic_none := (_filters->'epicIds') ? '_none';
    _epic_ids := ARRAY(
      SELECT v::bigint FROM jsonb_array_elements_text(_filters->'epicIds') v
      WHERE v <> '_none'
    );
  END IF;

  IF jsonb_typeof(_filters->'versions') = 'array' THEN
    _version_none := (_filters->'versions') ? '_none';
    _versions := ARRAY(
      SELECT v FROM jsonb_array_elements_text(_filters->'versions') v
      WHERE v <> '_none'
    );
  END IF;

  _fe_statuses := CASE WHEN jsonb_typeof(_filters->'feStatuses') = 'array'
    THEN ARRAY(SELECT jsonb_array_elements_text(_filters->'feStatuses')) END;
  _be_statuses := CASE WHEN jsonb_typeof(_filters->'beStatuses') = 'array'
    THEN ARRAY(SELECT jsonb_array_elements_text(_filters->'beStatuses')) END;

  IF jsonb_typeof(_filters->'assigneeIds') = 'array' THEN
    _assignee_unassigned := (_filters->'assigneeIds') ? '_unassigned';
    _assignee_ids := ARRAY(
      SELECT v::uuid FROM jsonb_array_elements_text(_filters->'assigneeIds') v
      WHERE v <> '_unassigned'
    );
  END IF;

  IF (_filters ? 'filterMineUserId') AND nullif(_filters->>'filterMineUserId','') IS NOT NULL THEN
    _filter_mine_user := (_filters->>'filterMineUserId')::uuid;
  END IF;

  _health := CASE WHEN jsonb_typeof(_filters->'health') = 'array'
    THEN ARRAY(SELECT jsonb_array_elements_text(_filters->'health')) END;

  IF jsonb_typeof(_filters->'labelIds') = 'array' THEN
    _label_none := (_filters->'labelIds') ? '_none';
    _label_ids := ARRAY(
      SELECT v::uuid FROM jsonb_array_elements_text(_filters->'labelIds') v
      WHERE v <> '_none'
    );
  END IF;

  _q := nullif(trim(coalesce(_search, '')), '');

  RETURN (
    WITH base AS (
      SELECT t.*
      FROM public.tickets t
      WHERE (t.ticket_type::text = 'Feedback') = COALESCE((_filters->>'feedback')::boolean, false) AND t.project_id = _project_id
        AND (jsonb_typeof(_filters->'ticketIds') IS DISTINCT FROM 'array' OR t.id = ANY(ARRAY(SELECT jsonb_array_elements_text(_filters->'ticketIds'))::uuid[]))
        AND (_q IS NULL OR t.title ILIKE '%'||_q||'%' OR t.formatted_id ILIKE '%'||_q||'%')
        AND (_types IS NULL OR cardinality(_types) = 0 OR t.ticket_type::text = ANY(_types))
        AND (jsonb_typeof(_filters->'sources') IS DISTINCT FROM 'array' OR jsonb_array_length(_filters->'sources') = 0 OR t.external_source = ANY(ARRAY(SELECT jsonb_array_elements_text(_filters->'sources'))))
        AND (
          (_status_ids IS NULL OR cardinality(_status_ids) = 0) AND coalesce(_status_none, false) = false
          OR (_status_ids IS NOT NULL AND cardinality(_status_ids) > 0 AND t.status_id = ANY(_status_ids))
          OR (coalesce(_status_none, false) AND t.status_id IS NULL)
        )
        AND (
          (_epic_ids IS NULL OR cardinality(_epic_ids) = 0) AND coalesce(_epic_none, false) = false
          OR (_epic_ids IS NOT NULL AND cardinality(_epic_ids) > 0 AND t.epic_id = ANY(_epic_ids))
          OR (coalesce(_epic_none, false) AND t.epic_id IS NULL)
        )
        AND (
          (_versions IS NULL OR cardinality(_versions) = 0) AND coalesce(_version_none, false) = false
          OR (_versions IS NOT NULL AND cardinality(_versions) > 0 AND t.version = ANY(_versions))
          OR (coalesce(_version_none, false) AND (t.version IS NULL OR btrim(t.version) = ''))
        )
        AND (
          _fe_statuses IS NULL OR cardinality(_fe_statuses) = 0
          OR (
            t.fe_status::text = ANY(_fe_statuses)
            AND EXISTS (SELECT 1 FROM public.ticket_assignees a WHERE a.ticket_id = t.id AND a.slot = 'FE')
          )
        )
        AND (
          _be_statuses IS NULL OR cardinality(_be_statuses) = 0
          OR (
            t.be_status::text = ANY(_be_statuses)
            AND EXISTS (SELECT 1 FROM public.ticket_assignees a WHERE a.ticket_id = t.id AND a.slot = 'BE')
          )
        )
        AND (
          (_assignee_ids IS NULL OR cardinality(_assignee_ids) = 0) AND coalesce(_assignee_unassigned, false) = false
          OR (_assignee_ids IS NOT NULL AND cardinality(_assignee_ids) > 0
              AND EXISTS (SELECT 1 FROM public.ticket_assignees a WHERE a.ticket_id = t.id AND a.user_id = ANY(_assignee_ids)))
          OR (coalesce(_assignee_unassigned, false)
              AND NOT EXISTS (SELECT 1 FROM public.ticket_assignees a WHERE a.ticket_id = t.id))
        )
        AND (
          (_label_ids IS NULL OR cardinality(_label_ids) = 0) AND coalesce(_label_none, false) = false
          OR (_label_ids IS NOT NULL AND cardinality(_label_ids) > 0
              AND EXISTS (SELECT 1 FROM public.ticket_labels tl WHERE tl.ticket_id = t.id AND tl.label_id = ANY(_label_ids)))
          OR (coalesce(_label_none, false)
              AND NOT EXISTS (SELECT 1 FROM public.ticket_labels tl WHERE tl.ticket_id = t.id))
        )
        AND (
          jsonb_typeof(_filters->'zeroEstimates') IS DISTINCT FROM 'array'
          OR NOT EXISTS (
            SELECT 1 FROM jsonb_array_elements_text(_filters->'zeroEstimates') z(d)
            WHERE NOT CASE z.d
              WHEN 'FE' THEN coalesce(t.current_fe_estimate, 0) = 0
              WHEN 'BE' THEN coalesce(t.current_be_estimate, 0) = 0
              WHEN 'Project' THEN coalesce(t.current_project_estimate, 0) = 0
              ELSE true END
          )
        )
        AND (
          jsonb_typeof(_filters->'acceptance') IS DISTINCT FROM 'array'
          OR jsonb_array_length(_filters->'acceptance') <> 1
          OR ((_filters->'acceptance'->>0) = 'populated') = (coalesce(btrim(t.acceptance_criteria), '') <> '')
        )
        AND (
          _filter_mine_user IS NULL
          OR EXISTS (SELECT 1 FROM public.ticket_assignees a WHERE a.ticket_id = t.id AND a.user_id = _filter_mine_user)
        )
        AND (
          _health IS NULL OR cardinality(_health) = 0
          OR EXISTS (
            SELECT 1
            FROM (
              VALUES
                ('FE'::text, t.actual_frontend_hours, t.current_fe_estimate),
                ('BE'::text, t.actual_backend_hours, t.current_be_estimate),
                ('Project'::text, t.actual_project_hours, t.current_project_estimate)
            ) AS hv(slot, actual, est)
            WHERE
              (
                (hv.slot IN ('FE','BE') AND EXISTS (
                  SELECT 1 FROM public.ticket_assignees a
                  WHERE a.ticket_id = t.id AND a.slot::text = hv.slot
                ))
                OR (hv.slot = 'Project' AND t.ticket_type = 'Proj')
              )
              AND hv.est > 0
              AND (
                ('good' = ANY(_health) AND (hv.actual / hv.est) < 0.8)
                OR ('warn' = ANY(_health) AND (hv.actual / hv.est) >= 0.8 AND (hv.actual / hv.est) < 1.0)
                OR ('bad' = ANY(_health) AND (hv.actual / hv.est) >= 1.0)
              )
          )
        )
    ),
    counted AS (SELECT count(*)::int AS n FROM base),
    page AS (
      SELECT b.*
      FROM base b
      ORDER BY
        CASE WHEN _sort = 'position' AND _dir = 'asc' THEN b.position END ASC,
        CASE WHEN _sort = 'position' AND _dir = 'desc' THEN b.position END DESC,
        CASE WHEN _sort = 'ticket_number' AND _dir = 'asc' THEN b.ticket_number END ASC,
        CASE WHEN _sort = 'ticket_number' AND _dir = 'desc' THEN b.ticket_number END DESC,
        CASE WHEN _sort = 'created_at' AND _dir = 'asc' THEN b.created_at END ASC,
        CASE WHEN _sort = 'created_at' AND _dir = 'desc' THEN b.created_at END DESC,
        CASE WHEN _sort = 'updated_at' AND _dir = 'asc' THEN b.updated_at END ASC,
        CASE WHEN _sort = 'updated_at' AND _dir = 'desc' THEN b.updated_at END DESC,
        CASE WHEN _sort = 'current_fe_estimate' AND _dir = 'asc' THEN b.current_fe_estimate END ASC,
        CASE WHEN _sort = 'current_fe_estimate' AND _dir = 'desc' THEN b.current_fe_estimate END DESC,
        CASE WHEN _sort = 'current_be_estimate' AND _dir = 'asc' THEN b.current_be_estimate END ASC,
        CASE WHEN _sort = 'current_be_estimate' AND _dir = 'desc' THEN b.current_be_estimate END DESC,
        CASE WHEN _sort = 'current_project_estimate' AND _dir = 'asc' THEN b.current_project_estimate END ASC,
        CASE WHEN _sort = 'current_project_estimate' AND _dir = 'desc' THEN b.current_project_estimate END DESC,
        CASE WHEN _sort = 'actual_frontend_hours' AND _dir = 'asc' THEN b.actual_frontend_hours END ASC,
        CASE WHEN _sort = 'actual_frontend_hours' AND _dir = 'desc' THEN b.actual_frontend_hours END DESC,
        CASE WHEN _sort = 'actual_backend_hours' AND _dir = 'asc' THEN b.actual_backend_hours END ASC,
        CASE WHEN _sort = 'actual_backend_hours' AND _dir = 'desc' THEN b.actual_backend_hours END DESC,
        CASE WHEN _sort = 'actual_project_hours' AND _dir = 'asc' THEN b.actual_project_hours END ASC,
        CASE WHEN _sort = 'actual_project_hours' AND _dir = 'desc' THEN b.actual_project_hours END DESC,
        CASE WHEN _sort = 'title' AND _dir = 'asc' THEN b.title END ASC,
        CASE WHEN _sort = 'title' AND _dir = 'desc' THEN b.title END DESC,
        CASE WHEN _sort = 'formatted_id' AND _dir = 'asc' THEN b.formatted_id END ASC,
        CASE WHEN _sort = 'formatted_id' AND _dir = 'desc' THEN b.formatted_id END DESC,
        b.ticket_number ASC
      LIMIT _limit OFFSET _offset
    )
    SELECT jsonb_build_object(
      'total', (SELECT n FROM counted),
      'rows', COALESCE((
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', p.id,
            'project_id', p.project_id,
            'ticket_number', p.ticket_number,
            'formatted_id', p.formatted_id,
            'title', p.title,
            'ticket_type', p.ticket_type,
            'status_id', p.status_id,
            'fe_status', p.fe_status,
            'be_status', p.be_status,
            'project_status_override', p.project_status_override,
            'epic_id', p.epic_id,
            'epic', CASE WHEN p.epic_id IS NOT NULL THEN
              (SELECT jsonb_build_object('epic_name', e.epic_name)
                 FROM public.project_epics e WHERE e.id = p.epic_id)
              END,
            'version', p.version,
            'original_fe_estimate', p.original_fe_estimate,
            'original_be_estimate', p.original_be_estimate,
            'original_project_estimate', p.original_project_estimate,
            'current_fe_estimate', p.current_fe_estimate,
            'current_be_estimate', p.current_be_estimate,
            'current_project_estimate', p.current_project_estimate,
            'actual_frontend_hours', p.actual_frontend_hours,
            'actual_backend_hours', p.actual_backend_hours,
            'actual_project_hours', p.actual_project_hours,
            'external_source', p.external_source, 'has_acceptance_criteria', coalesce(btrim(p.acceptance_criteria), '') <> '',
            'position', p.position,
            'created_at', p.created_at,
            'updated_at', p.updated_at,
            'cr_approval', p.cr_approval,
            'cr_decided_by', p.cr_decided_by,
            'cr_decided_at', p.cr_decided_at,
            'parent_ticket_id', p.parent_ticket_id,
            'bug_sub_number', p.bug_sub_number,
            'parent', CASE WHEN p.parent_ticket_id IS NOT NULL THEN
              (SELECT jsonb_build_object('id', pt.id, 'formatted_id', pt.formatted_id)
                 FROM public.tickets pt WHERE pt.id = p.parent_ticket_id)
              END,
            'label_ids', COALESCE((
              SELECT jsonb_agg(tl.label_id ORDER BY tl.created_at, tl.label_id)
              FROM public.ticket_labels tl WHERE tl.ticket_id = p.id
            ), '[]'::jsonb),
            'assignees', COALESCE((
              SELECT jsonb_agg(jsonb_build_object(
                'user_id', a.user_id,
                'slot', a.slot,
                'created_at', a.created_at,
                'member', (SELECT jsonb_build_object('id', tm.id, 'name', tm.name, 'avatar_color', tm.avatar_color) FROM public.team_members tm WHERE tm.id = a.user_id)
              ) ORDER BY a.created_at)
              FROM public.ticket_assignees a WHERE a.ticket_id = p.id
            ), '[]'::jsonb)
          )
        )
        FROM page p
      ), '[]'::jsonb)
    )
  );
END;
$function$;

NOTIFY pgrst, 'reload schema';