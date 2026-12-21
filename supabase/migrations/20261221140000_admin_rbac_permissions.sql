-- ============================================================================
-- Migration: Per-User Custom Permissions (RBAC) for Mission Control
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Features:
--   1. Adds is_owner, display_name, and permissions (jsonb checkboxes) to
--      public.admin_whitelist_emails.
--   2. Backfills existing whitelisted organizers as Owners (no lockout!).
--   3. Adds public.has_perm(p_perm text) + Owner-only Access Management RPCs.
--   4. Enforces per-section permissions in Supabase RLS across all admin tables.
--      Public SELECT policies remain completely untouched.
--   5. Safe for BOTH Auth0 JWTs (text sub + verified email) and Supabase UUIDs.
-- ============================================================================

begin;

-- 1. Extend public.admin_whitelist_emails with per-user permission flags
alter table public.admin_whitelist_emails
  add column if not exists display_name text,
  add column if not exists is_owner boolean not null default false,
  add column if not exists permissions jsonb not null default '{}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

-- Ensure all currently existing whitelisted organizers remain Owners (zero lockout)
update public.admin_whitelist_emails
set is_owner = true
where is_owner = false;

-- 2. Resolve the caller's verified email & owner/permission row safely
create or replace function public.current_admin_email()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_jwt jsonb := coalesce(auth.jwt(), '{}'::jsonb);
  v_sub text := nullif(v_jwt ->> 'sub', '');
  v_email text := lower(btrim(coalesce(v_jwt ->> 'email', '')));
  v_verified boolean := lower(coalesce(v_jwt ->> 'email_verified', '')) = 'true';
  v_role text := coalesce(v_jwt ->> 'role', '');
  v_db_email text;
begin
  if v_sub is null or v_role <> 'authenticated' then
    return null;
  end if;

  -- Supabase Auth UUID user: read authoritative email from auth.users
  if v_sub ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select lower(btrim(u.email)) into v_db_email
    from auth.users u
    where u.id = v_sub::uuid
      and u.email_confirmed_at is not null;
    if v_db_email is not null then
      return v_db_email;
    end if;
    -- Fallback to admin_users.email if present
    select lower(btrim(a.email)) into v_db_email
    from public.admin_users a
    where a.user_id = v_sub::uuid;
    if v_db_email is not null then
      return v_db_email;
    end if;
  end if;

  -- Auth0 / OIDC JWT: require email_verified = true
  if v_email <> '' and v_verified then
    return v_email;
  end if;

  return null;
end;
$$;

-- 3. Check if caller is an Owner (full access + manages permissions)
create or replace function public.is_owner()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := public.current_admin_email();
begin
  if v_email is null then
    return false;
  end if;
  return exists (
    select 1 from public.admin_whitelist_emails w
    where w.email = v_email and w.is_owner = true
  );
end;
$$;

-- 4. Check a specific per-user permission checkbox (Owners always return true)
create or replace function public.has_perm(p_perm text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := public.current_admin_email();
  v_row public.admin_whitelist_emails%rowtype;
begin
  if v_email is null then
    return false;
  end if;

  select * into v_row
  from public.admin_whitelist_emails w
  where w.email = v_email
  limit 1;

  if not found then
    -- Legacy admin_users UUID row not yet mirrored into whitelist gets full access
    if exists (select 1 from public.admin_users a where a.user_id::text = coalesce(auth.jwt() ->> 'sub', '')) then
      return true;
    end if;
    return false;
  end if;

  if v_row.is_owner then
    return true;
  end if;

  if p_perm is null or btrim(p_perm) = '' then
    return true;
  end if;

  return coalesce((v_row.permissions ->> p_perm)::boolean, false);
end;
$$;

-- Granular helper for site_settings rows
create or replace function public.has_site_setting_perm(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when public.has_perm('settings') then true
    when p_key = 'announcement_bar' then public.has_perm('announcement')
    when p_key = 'member_profile_overrides' then public.has_perm('member_profiles')
    when p_key like 'member_badge%' then public.has_perm('badges')
    when p_key = 'team_page' then public.has_perm('team')
    else false
  end;
$$;

-- Refresh is_admin() & is_org_admin() so any whitelisted user passes base Mission Control gate
create or replace function public.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := public.current_admin_email();
  v_sub text := nullif(coalesce(auth.jwt(), '{}'::jsonb) ->> 'sub', '');
begin
  if v_sub is null or coalesce(auth.jwt() ->> 'role', '') <> 'authenticated' then
    return false;
  end if;
  if v_email is not null and exists (
    select 1 from public.admin_whitelist_emails w where w.email = v_email
  ) then
    return true;
  end if;
  return exists (
    select 1 from public.admin_users a where a.user_id::text = v_sub
  );
end;
$$;

create or replace function public.is_org_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin();
$$;

-- Return full permission profile on Mission Control login
create or replace function public.verify_and_link_admin()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jwt jsonb := coalesce(auth.jwt(), '{}'::jsonb);
  v_sub text := nullif(v_jwt ->> 'sub', '');
  v_email text := coalesce(public.current_admin_email(), lower(btrim(coalesce(v_jwt ->> 'email', ''))));
  v_is_uuid boolean := v_sub ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
  v_row public.admin_whitelist_emails%rowtype;
  v_has_row boolean := false;
begin
  if v_sub is null then
    return jsonb_build_object('allowed', false, 'reason', 'UNAUTHENTICATED');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('allowed', false, 'reason', 'NOT_WHITELISTED', 'email', v_email);
  end if;

  if v_email <> '' then
    select * into v_row from public.admin_whitelist_emails w where w.email = v_email limit 1;
    v_has_row := found;
  end if;

  if v_is_uuid and v_email <> '' then
    insert into public.admin_users (user_id, email)
    values (v_sub::uuid, v_email)
    on conflict (user_id) do update set email = excluded.email;
  end if;

  return jsonb_build_object(
    'allowed', true,
    'email', v_email,
    'provider', case when v_is_uuid then 'supabase' else 'auth0' end,
    'display_name', case when v_has_row then coalesce(v_row.display_name, '') else '' end,
    'is_owner', case when v_has_row then v_row.is_owner else true end,
    'permissions', case when v_has_row then v_row.permissions else '{}'::jsonb end
  );
end;
$$;

-- 5. Access & Permissions Management RPCs (Owner or `access` permission)
create or replace function public.admin_list_access()
returns table (
  email text,
  display_name text,
  note text,
  is_owner boolean,
  permissions jsonb,
  added_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_perm('access') then
    raise exception 'Permission denied: access management required' using errcode = '42501';
  end if;
  return query
    select w.email, w.display_name, w.note, w.is_owner, w.permissions, w.added_at, w.updated_at
    from public.admin_whitelist_emails w
    order by w.is_owner desc, w.email asc;
end;
$$;

create or replace function public.admin_save_access(
  p_email text,
  p_display_name text default null,
  p_note text default null,
  p_is_owner boolean default false,
  p_permissions jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_caller_owner boolean := public.is_owner();
  v_existing public.admin_whitelist_emails%rowtype;
  v_clean_perms jsonb := case when jsonb_typeof(p_permissions) = 'object' then p_permissions else '{}'::jsonb end;
  v_owner_count integer;
begin
  if not public.has_perm('access') then
    return jsonb_build_object('ok', false, 'message', 'You do not have permission to manage access.');
  end if;

  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    return jsonb_build_object('ok', false, 'message', 'Enter a valid email address.');
  end if;

  select * into v_existing from public.admin_whitelist_emails w where w.email = v_email;

  -- Only Owners can grant/revoke Owner status or edit an Owner's record
  if (p_is_owner or coalesce(v_existing.is_owner, false)) and not v_caller_owner then
    return jsonb_build_object('ok', false, 'message', 'Only an Owner can change Owner accounts.');
  end if;

  -- Never allow removing the last Owner
  if coalesce(v_existing.is_owner, false) and not p_is_owner then
    select count(*) into v_owner_count from public.admin_whitelist_emails where is_owner = true;
    if v_owner_count <= 1 then
      return jsonb_build_object('ok', false, 'message', 'Cannot demote the last remaining Owner.');
    end if;
  end if;

  insert into public.admin_whitelist_emails (email, display_name, note, is_owner, permissions, added_by, updated_at)
  values (
    v_email,
    nullif(btrim(coalesce(p_display_name, '')), ''),
    nullif(btrim(coalesce(p_note, '')), ''),
    coalesce(p_is_owner, false),
    v_clean_perms,
    public.current_admin_email(),
    now()
  )
  on conflict (email) do update set
    display_name = excluded.display_name,
    note = excluded.note,
    is_owner = excluded.is_owner,
    permissions = excluded.permissions,
    updated_at = now();

  return jsonb_build_object('ok', true, 'email', v_email);
end;
$$;

create or replace function public.admin_delete_access(p_email text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_target public.admin_whitelist_emails%rowtype;
  v_owner_count integer;
begin
  if not public.has_perm('access') then
    return jsonb_build_object('ok', false, 'message', 'You do not have permission to remove users.');
  end if;

  select * into v_target from public.admin_whitelist_emails w where w.email = v_email;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'User not found.');
  end if;

  if v_target.is_owner then
    if not public.is_owner() then
      return jsonb_build_object('ok', false, 'message', 'Only an Owner can remove an Owner.');
    end if;
    select count(*) into v_owner_count from public.admin_whitelist_emails where is_owner = true;
    if v_owner_count <= 1 then
      return jsonb_build_object('ok', false, 'message', 'Cannot remove the last remaining Owner.');
    end if;
  end if;

  delete from public.admin_whitelist_emails where email = v_email;
  delete from public.admin_users where lower(btrim(email)) = v_email;

  return jsonb_build_object('ok', true, 'removed', v_email);
end;
$$;

-- Restrict helper & RPC execution grants
revoke all on function public.current_admin_email() from public, anon;
grant execute on function public.current_admin_email() to authenticated;

revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

revoke all on function public.has_perm(text) from public, anon;
grant execute on function public.has_perm(text) to authenticated;

revoke all on function public.has_site_setting_perm(text) from public, anon;
grant execute on function public.has_site_setting_perm(text) to authenticated;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.is_org_admin() from public, anon;
grant execute on function public.is_org_admin() to authenticated;

revoke all on function public.verify_and_link_admin() from public, anon;
grant execute on function public.verify_and_link_admin() to authenticated;

revoke all on function public.admin_list_access() from public, anon;
grant execute on function public.admin_list_access() to authenticated;

revoke all on function public.admin_save_access(text, text, text, boolean, jsonb) from public, anon;
grant execute on function public.admin_save_access(text, text, text, boolean, jsonb) to authenticated;

revoke all on function public.admin_delete_access(text) from public, anon;
grant execute on function public.admin_delete_access(text) to authenticated;

-- 6. Enforce per-user permissions directly in Supabase RLS policies
--    (Drops old broad `is_admin()` admin policies and replaces them with `has_perm(...)`.
--     Public read policies are never modified.)
do $$
declare
  rec record;
begin
  -- Table -> permission mapping
  for rec in
    select * from (values
      ('events', 'events'),
      ('event_registrations', 'registrations'),
      ('attendance_records', 'attendance'),
      ('certificate_global_settings', 'certificates'),
      ('event_certificates', 'certificates'),
      ('event_partners', 'certificates'),
      ('credential_receipts', 'certificates'),
      ('cert_audit_log', 'certificates'),
      ('certificate_templates', 'certificates'),
      ('certificates', 'certificates'),
      ('blog_series', 'blog'),
      ('blog_entries', 'blog'),
      ('projects', 'projects'),
      ('resources', 'resources'),
      ('team_members', 'team'),
      ('team_departments', 'team'),
      ('leaderboard_periods', 'leaderboard'),
      ('point_rules', 'leaderboard'),
      ('community_points', 'leaderboard'),
      ('sponsored_leaderboards', 'leaderboard'),
      ('sponsored_leaderboard_entries', 'leaderboard'),
      ('easter_egg_settings', 'easter_eggs'),
      ('easter_egg_prizes', 'easter_eggs'),
      ('easter_egg_participants', 'easter_eggs'),
      ('easter_egg_wheel_state', 'easter_eggs')
    ) as t(tbl, perm)
  loop
    if to_regclass('public.' || rec.tbl) is not null then
      -- Drop known legacy broad admin policies on this table
      execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_read', rec.tbl);
      execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_write', rec.tbl);
      execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_all', rec.tbl);
      execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_select', rec.tbl);
      execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_insert', rec.tbl);
      execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_update', rec.tbl);
      execute format('drop policy if exists %I on public.%I', rec.tbl || '_admin_delete', rec.tbl);
      execute format('drop policy if exists %I on public.%I', 'rbac_' || rec.tbl || '_all', rec.tbl);

      -- Special short policy names from older migrations
      execute format('drop policy if exists cgs_admin on public.%I', rec.tbl);
      execute format('drop policy if exists ec_admin on public.%I', rec.tbl);
      execute format('drop policy if exists ep_admin on public.%I', rec.tbl);
      execute format('drop policy if exists att_admin on public.%I', rec.tbl);
      execute format('drop policy if exists receipts_admin_read on public.%I', rec.tbl);
      execute format('drop policy if exists receipts_admin_status on public.%I', rec.tbl);
      execute format('drop policy if exists audit_admin_read on public.%I', rec.tbl);
      execute format('drop policy if exists ees_admin on public.%I', rec.tbl);
      execute format('drop policy if exists eep_admin on public.%I', rec.tbl);
      execute format('drop policy if exists eepar_admin on public.%I', rec.tbl);
      execute format('drop policy if exists eews_admin on public.%I', rec.tbl);
      execute format('drop policy if exists blog_admin_read on public.%I', rec.tbl);
      execute format('drop policy if exists blog_admin_write on public.%I', rec.tbl);
      execute format('drop policy if exists team_admin_read on public.%I', rec.tbl);
      execute format('drop policy if exists team_admin_write on public.%I', rec.tbl);
      execute format('drop policy if exists periods_admin_read on public.%I', rec.tbl);
      execute format('drop policy if exists periods_admin_write on public.%I', rec.tbl);
      execute format('drop policy if exists sponsored_admin_read on public.%I', rec.tbl);
      execute format('drop policy if exists sponsored_admin_write on public.%I', rec.tbl);
      execute format('drop policy if exists sponsored_entries_admin_read on public.%I', rec.tbl);
      execute format('drop policy if exists sponsored_entries_admin_write on public.%I', rec.tbl);

      execute format(
        'create policy %I on public.%I for all to authenticated using (public.has_perm(%L)) with check (public.has_perm(%L))',
        'rbac_' || rec.tbl || '_all', rec.tbl, rec.perm, rec.perm
      );
    end if;
  end loop;

  -- site_settings: granular per-key write + read access
  if to_regclass('public.site_settings') is not null then
    drop policy if exists settings_admin_read on public.site_settings;
    drop policy if exists settings_admin_write on public.site_settings;
    drop policy if exists rbac_site_settings_select on public.site_settings;
    drop policy if exists rbac_site_settings_write on public.site_settings;

    create policy rbac_site_settings_select on public.site_settings
      for select to authenticated
      using (public.is_admin());

    create policy rbac_site_settings_write on public.site_settings
      for all to authenticated
      using (public.has_site_setting_perm(key))
      with check (public.has_site_setting_perm(key));
  end if;

  -- audit_logs: anyone whitelisted can INSERT logs; only `audit` permission can SELECT
  if to_regclass('public.audit_logs') is not null then
    drop policy if exists audit_admin_read on public.audit_logs;
    drop policy if exists audit_admin_insert on public.audit_logs;
    drop policy if exists rbac_audit_logs_select on public.audit_logs;
    drop policy if exists rbac_audit_logs_insert on public.audit_logs;

    create policy rbac_audit_logs_select on public.audit_logs
      for select to authenticated
      using (public.has_perm('audit'));

    create policy rbac_audit_logs_insert on public.audit_logs
      for insert to authenticated
      with check (public.is_admin());
  end if;

  -- admin_whitelist_emails: strictly `access` permission (or self read)
  drop policy if exists admin_whitelist_admin_all on public.admin_whitelist_emails;
  drop policy if exists rbac_whitelist_self on public.admin_whitelist_emails;
  drop policy if exists rbac_whitelist_manage on public.admin_whitelist_emails;

  create policy rbac_whitelist_self on public.admin_whitelist_emails
    for select to authenticated
    using (email = public.current_admin_email());

  create policy rbac_whitelist_manage on public.admin_whitelist_emails
    for all to authenticated
    using (public.has_perm('access'))
    with check (public.has_perm('access'));
end $$;

commit;
