-- Ticket activity log: what happened to a ticket, shown inside Discussion ------
CREATE TABLE public.ticket_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.tickets(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.team_members(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('status_changed','label_added','label_removed','feedback_converted','child_logged')),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ticket_activities_ticket_created_idx ON public.ticket_activities (ticket_id, created_at);
CREATE INDEX ticket_activities_actor_idx ON public.ticket_activities (actor_id);

-- Read-only for signed-in colleagues; rows are written by the triggers below only.
GRANT SELECT ON public.ticket_activities TO authenticated;
GRANT ALL ON public.ticket_activities TO service_role;
ALTER TABLE public.ticket_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "ticket_activities: view with ticket access" ON public.ticket_activities
  FOR SELECT TO authenticated USING (public.current_can_access_ticket(ticket_id));

-- Status changes, Feedback conversion and tickets logged under a parent ---------
CREATE OR REPLACE FUNCTION public.log_ticket_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _actor uuid;
  _d jsonb := '{}'::jsonb;
  _disc_changed boolean := false;
BEGIN
  IF current_setting('app.allow_unarchive', true) = 'on'
     OR current_setting('app.skip_ticket_activity', true) = 'on' THEN
    RETURN NULL;
  END IF;
  _actor := public.current_team_member_id();

  IF TG_OP = 'UPDATE' THEN
    IF OLD.ticket_type::text = 'Feedback' AND NEW.ticket_type::text <> 'Feedback' THEN
      INSERT INTO public.ticket_activities (ticket_id, actor_id, kind, details)
      VALUES (NEW.id, _actor, 'feedback_converted', jsonb_build_object(
        'from_id', OLD.formatted_id, 'to_id', NEW.formatted_id, 'to_type', NEW.ticket_type::text));
    END IF;

    -- Blank <-> first value on a side is an assignment side effect, not a status change.
    IF OLD.fe_status IS NOT NULL AND NEW.fe_status IS NOT NULL AND OLD.fe_status <> NEW.fe_status THEN
      _d := _d || jsonb_build_object('fe', jsonb_build_object('from', OLD.fe_status::text, 'to', NEW.fe_status::text));
    END IF;
    IF OLD.be_status IS NOT NULL AND NEW.be_status IS NOT NULL AND OLD.be_status <> NEW.be_status THEN
      _d := _d || jsonb_build_object('be', jsonb_build_object('from', OLD.be_status::text, 'to', NEW.be_status::text));
    END IF;
    _disc_changed := OLD.fe_status IS DISTINCT FROM NEW.fe_status OR OLD.be_status IS DISTINCT FROM NEW.be_status;

    IF OLD.status_id IS DISTINCT FROM NEW.status_id THEN
      _d := _d || jsonb_build_object('overall', jsonb_build_object(
        'from', (SELECT jsonb_build_object('id', s.id, 'name', s.name, 'color', s.color) FROM public.statuses s WHERE s.id = OLD.status_id),
        'to',   (SELECT jsonb_build_object('id', s.id, 'name', s.name, 'color', s.color) FROM public.statuses s WHERE s.id = NEW.status_id),
        'automatic', (_disc_changed OR (OLD.project_status_override AND NOT NEW.project_status_override))));
    END IF;

    IF _d <> '{}'::jsonb THEN
      INSERT INTO public.ticket_activities (ticket_id, actor_id, kind, details)
      VALUES (NEW.id, _actor, 'status_changed', _d);
    END IF;
  END IF;

  IF NEW.parent_ticket_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.parent_ticket_id IS DISTINCT FROM NEW.parent_ticket_id) THEN
    INSERT INTO public.ticket_activities (ticket_id, actor_id, kind, details)
    SELECT p.id, _actor, 'child_logged', jsonb_build_object(
      'ticket_id', NEW.id, 'formatted_id', NEW.formatted_id, 'title', NEW.title, 'type', NEW.ticket_type::text)
    FROM public.tickets p WHERE p.id = NEW.parent_ticket_id;
  END IF;

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Logging must never block a ticket save.
  RAISE WARNING 'log_ticket_activity failed: %', SQLERRM;
  RETURN NULL;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.log_ticket_activity() FROM public, anon, authenticated;

-- No column list: the overall status is set by a BEFORE trigger, which a column-specific trigger would miss.
CREATE TRIGGER tickets_log_activity_update
AFTER UPDATE ON public.tickets
FOR EACH ROW
WHEN (OLD.status_id IS DISTINCT FROM NEW.status_id
   OR OLD.fe_status IS DISTINCT FROM NEW.fe_status
   OR OLD.be_status IS DISTINCT FROM NEW.be_status
   OR OLD.ticket_type IS DISTINCT FROM NEW.ticket_type
   OR OLD.parent_ticket_id IS DISTINCT FROM NEW.parent_ticket_id)
EXECUTE FUNCTION public.log_ticket_activity();

CREATE TRIGGER tickets_log_activity_insert
AFTER INSERT ON public.tickets
FOR EACH ROW
WHEN (NEW.parent_ticket_id IS NOT NULL)
EXECUTE FUNCTION public.log_ticket_activity();

-- Labels added to / removed from a ticket ---------------------------------------
CREATE OR REPLACE FUNCTION public.log_ticket_label_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _row public.ticket_labels;
  _label jsonb;
BEGIN
  IF current_setting('app.allow_unarchive', true) = 'on'
     OR current_setting('app.skip_ticket_activity', true) = 'on' THEN
    RETURN NULL;
  END IF;
  IF TG_OP = 'DELETE' THEN _row := OLD; ELSE _row := NEW; END IF;

  -- Skip when the ticket itself is going away, or the label was deleted in Admin.
  IF NOT EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = _row.ticket_id) THEN RETURN NULL; END IF;
  SELECT jsonb_build_object('label_id', l.id, 'name', l.name, 'color', l.color) INTO _label
    FROM public.labels l WHERE l.id = _row.label_id;
  IF _label IS NULL THEN RETURN NULL; END IF;

  INSERT INTO public.ticket_activities (ticket_id, actor_id, kind, details)
  VALUES (
    _row.ticket_id,
    CASE WHEN TG_OP = 'INSERT' THEN COALESCE(_row.created_by, public.current_team_member_id())
         ELSE public.current_team_member_id() END,
    CASE WHEN TG_OP = 'INSERT' THEN 'label_added' ELSE 'label_removed' END,
    _label);
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- Logging must never block a label change.
  RAISE WARNING 'log_ticket_label_activity failed: %', SQLERRM;
  RETURN NULL;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.log_ticket_label_activity() FROM public, anon, authenticated;

CREATE TRIGGER ticket_labels_log_activity
AFTER INSERT OR DELETE ON public.ticket_labels
FOR EACH ROW EXECUTE FUNCTION public.log_ticket_label_activity();

-- Live refresh of the Discussion feed -------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'ticket_activities') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.ticket_activities;
  END IF;
END $$;

-- Project archive / restore / purge include activity ----------------------------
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
  PERFORM set_config('app.skip_ticket_activity', 'on', true);
  WITH
    del_logs AS (DELETE FROM public.time_logs WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_changes AS (DELETE FROM public.ticket_estimate_changes WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_comments AS (DELETE FROM public.ticket_comments WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_assignees AS (DELETE FROM public.ticket_assignees WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_labels AS (DELETE FROM public.ticket_labels WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
    del_activities AS (DELETE FROM public.ticket_activities WHERE ticket_id = ANY(ticket_ids) RETURNING 1),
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
    'ticket_activities', (SELECT count(*) FROM del_activities),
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
  PERFORM set_config('app.skip_ticket_activity', 'off', true);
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
    'ticket_activities', COALESCE((SELECT jsonb_agg(to_jsonb(ac)) FROM public.ticket_activities ac WHERE ac.ticket_id IN (SELECT id FROM public.tickets WHERE project_id = _project_id)), '[]'::jsonb),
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

  -- Activity history: restored as recorded; older archives have none.
  INSERT INTO public.ticket_activities (id, ticket_id, actor_id, kind, details, created_at)
  SELECT (r->>'id')::uuid, (r->>'ticket_id')::uuid,
    (SELECT tm.id FROM public.team_members tm
      WHERE tm.id = COALESCE((_member_map->>(r->>'actor_id'))::uuid, NULLIF(r->>'actor_id','')::uuid)),
    r->>'kind', COALESCE(r->'details', '{}'::jsonb),
    COALESCE((r->>'created_at')::timestamptz, now())
  FROM jsonb_array_elements(COALESCE(_payload->'ticket_activities', '[]'::jsonb)) r
  WHERE r->>'kind' IN ('status_changed','label_added','label_removed','feedback_converted','child_logged')
    AND EXISTS (SELECT 1 FROM public.tickets t WHERE t.id = (r->>'ticket_id')::uuid)
  ON CONFLICT DO NOTHING;

  PERFORM set_config('app.allow_unarchive', 'off', true);

  RETURN jsonb_build_object('ok', true, 'skipped_sprint_commitments', skipped_commitments);
END;
$function$;

NOTIFY pgrst, 'reload schema';
