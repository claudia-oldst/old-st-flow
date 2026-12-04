ALTER TABLE public.epic_discounts
  ADD COLUMN IF NOT EXISTS ticket_ids uuid[] NOT NULL DEFAULT '{}'::uuid[];

COMMENT ON COLUMN public.epic_discounts.ticket_ids IS
  'Optional tickets this discount line relates to (reference only; billing uses hours).';

CREATE OR REPLACE FUNCTION public.validate_epic_discount()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
DECLARE
  ep_proj uuid;
  bad_count integer;
BEGIN
  SELECT project_id INTO ep_proj FROM public.project_epics WHERE id = NEW.epic_id;
  IF ep_proj IS NULL THEN
    RAISE EXCEPTION 'Epic % not found', NEW.epic_id;
  END IF;
  IF ep_proj <> NEW.project_id THEN
    RAISE EXCEPTION 'Epic must belong to the same project as the discount';
  END IF;

  IF NEW.ticket_ids IS NULL THEN
    NEW.ticket_ids := '{}'::uuid[];
  END IF;

  -- Only validate links when they are set or changed, so editing hours or the
  -- reason on a discount whose ticket was later deleted is never blocked.
  IF cardinality(NEW.ticket_ids) > 0
     AND (TG_OP = 'INSERT' OR NEW.ticket_ids IS DISTINCT FROM OLD.ticket_ids) THEN
    NEW.ticket_ids := ARRAY(SELECT DISTINCT x FROM unnest(NEW.ticket_ids) x WHERE x IS NOT NULL);
    SELECT count(*) INTO bad_count
    FROM unnest(NEW.ticket_ids) x
    WHERE NOT EXISTS (
      SELECT 1 FROM public.tickets t
      WHERE t.id = x
        AND t.project_id = NEW.project_id
        AND t.ticket_type <> 'Feedback'
    );
    IF bad_count > 0 THEN
      RAISE EXCEPTION 'Linked tickets must belong to the same project as the discount and cannot be Feedback';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Restore: carry ticket_ids through rehydrate_project. The live definition is
-- patched in place (two exact, single-occurrence snippets in the discount
-- insert) and the migration aborts if either snippet is not found exactly once.
DO $do$
DECLARE
  def text := pg_get_functiondef('public.rehydrate_project(uuid, jsonb, jsonb)'::regprocedure);
  cols_old constant text := 'hours, reason, created_by, created_at, updated_at, applied_at)';
  cols_new constant text := 'hours, reason, created_by, created_at, updated_at, applied_at, ticket_ids)';
  val_old constant text := $v$COALESCE(NULLIF(r->>'applied_at','')::timestamptz, (r->>'created_at')::timestamptz, now())$v$;
  val_new constant text := $v$COALESCE(NULLIF(r->>'applied_at','')::timestamptz, (r->>'created_at')::timestamptz, now()),
    CASE WHEN jsonb_typeof(r->'ticket_ids') = 'array' THEN ARRAY(
      SELECT x::uuid FROM jsonb_array_elements_text(r->'ticket_ids') x
      WHERE EXISTS (
        SELECT 1 FROM public.tickets t
        WHERE t.id = x::uuid AND t.project_id = _project_id AND t.ticket_type <> 'Feedback'
      )
    ) ELSE '{}'::uuid[] END$v$;
BEGIN
  IF position('ticket_ids' in def) > 0 THEN
    RETURN; -- already patched
  END IF;
  IF (length(def) - length(replace(def, cols_old, ''))) / length(cols_old) <> 1
     OR (length(def) - length(replace(def, val_old, ''))) / length(val_old) <> 1 THEN
    RAISE EXCEPTION 'rehydrate_project discount insert not found exactly once; aborting';
  END IF;
  def := replace(def, cols_old, cols_new);
  def := replace(def, val_old, val_new);
  EXECUTE def;
END
$do$;