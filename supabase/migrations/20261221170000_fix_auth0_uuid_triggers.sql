-- ============================================================================
-- Migration: Fix Auth0 non-UUID `sub` crashes (`invalid input syntax for type uuid`)
-- Auth0 JWT `sub` values look like "google-oauth2|103622864285700983794",
-- NOT UUIDs. Any trigger, RPC, or RLS policy calling raw auth.uid() crashes
-- when deleting events (cascades into cert_audit()), saving certificates
-- (ec_before_write()), or awarding leaderboard points (record_community_activity()).
-- ============================================================================

-- 1. Safe UUID extractor: returns NULL for Auth0 text subs instead of throwing
create or replace function public.safe_auth_uid()
returns uuid
language sql
stable
set search_path = ''
as $$
  select case
    when (auth.jwt() ->> 'sub') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then (auth.jwt() ->> 'sub')::uuid
    else null
  end;
$$;

grant execute on function public.safe_auth_uid() to anon, authenticated;

-- 2. Fix cert_audit() trigger (was crashing DELETE FROM events via cascade!)
create or replace function public.cert_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.cert_audit_log (actor, action, table_name, event_id)
  values (
    public.safe_auth_uid(),
    tg_op,
    tg_table_name,
    coalesce((to_jsonb(new) ->> 'event_id')::uuid, (to_jsonb(old) ->> 'event_id')::uuid)
  );
  return null;
end $$;

-- 3. Fix ec_before_write() trigger (was crashing INSERT/UPDATE on event_certificates)
create or replace function public.ec_before_write()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  skip text[] := array['claims_enabled', 'purge_at', 'details_updated_at', 'updated_by'];
begin
  new.purge_at := public.event_purge_at(new.event_date);
  new.updated_by := coalesce(public.safe_auth_uid(), new.updated_by);
  if tg_op = 'INSERT'
     or (to_jsonb(new) - skip) is distinct from (to_jsonb(old) - skip) then
    new.details_updated_at := now();
  end if;
  return new;
end $$;

-- 4. Fix record_community_activity() RPC (was crashing leaderboard point awards)
create or replace function public.record_community_activity(
  p_period_id uuid,
  p_student_name text,
  p_student_email text,
  p_activity_type text,
  p_source_ref text,
  p_note text default ''
)
returns uuid
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  r public.point_rules%rowtype;
  v_hash text;
  v_id uuid;
  v_count integer;
begin
  if not public.has_perm('leaderboard') then
    raise exception 'Permission denied: leaderboard access required';
  end if;
  if nullif(trim(p_student_name), '') is null or nullif(trim(p_student_email), '') is null then
    raise exception 'Student name and email are required';
  end if;
  if nullif(trim(p_source_ref), '') is null then
    raise exception 'A source/reference is required to prevent duplicate credit';
  end if;
  if not exists (select 1 from public.leaderboard_periods where id = p_period_id and enabled = true) then
    raise exception 'This leaderboard period is not active for scoring';
  end if;
  select * into r from public.point_rules where activity_type = p_activity_type and enabled = true;
  if not found then
    raise exception 'This activity type is not enabled';
  end if;
  v_hash := encode(extensions.digest(lower(trim(p_student_email)), 'sha256'), 'hex');
  select count(*) into v_count
  from public.community_points
  where period_id = p_period_id and email_hash = v_hash and activity_type = p_activity_type;
  if v_count >= r.max_per_period then
    raise exception 'This student has reached the point limit for this activity in the selected period';
  end if;
  insert into public.community_points(period_id, student_name, email_hash, activity_type, source_ref, points, note, recorded_by)
  values (p_period_id, trim(p_student_name), v_hash, p_activity_type, trim(p_source_ref), r.points, coalesce(p_note, ''), public.safe_auth_uid())
  returning id into v_id;
  return v_id;
end $$;

revoke all on function public.record_community_activity(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.record_community_activity(uuid, text, text, text, text, text) to authenticated;

-- 5. Fix admin_users_self_read policy (avoid uuid cast error on Auth0 JWTs)
drop policy if exists admin_users_self_read on public.admin_users;
create policy admin_users_self_read on public.admin_users
  for select to authenticated
  using (user_id::text = coalesce(auth.jwt() ->> 'sub', ''));
