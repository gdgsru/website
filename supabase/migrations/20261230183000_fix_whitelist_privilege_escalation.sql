-- Fix C-01: Critical Owner privilege escalation via direct PostgREST writes on admin_whitelist_emails.
-- Previously, policy rbac_whitelist_manage allowed ANY non-owner with has_perm('access') to
-- INSERT/UPDATE/DELETE directly on public.admin_whitelist_emails, bypassing the Owner-only and
-- last-Owner checks enforced inside admin_save_access() and admin_delete_access().
--
-- Fix:
--   1. Drop rbac_whitelist_manage (keep rbac_whitelist_self SELECT only).
--   2. Revoke INSERT, UPDATE, DELETE on public.admin_whitelist_emails from anon, authenticated.
--   3. Add audit_logs entries to admin_save_access() and admin_delete_access().

drop policy if exists rbac_whitelist_manage on public.admin_whitelist_emails;
revoke insert, update, delete on table public.admin_whitelist_emails from anon, authenticated;

create or replace function public.admin_save_access(
  p_email text,
  p_display_name text default null::text,
  p_note text default null::text,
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

  insert into public.audit_logs (actor_id, action, table_name, record_id)
  values (
    public.safe_auth_uid(),
    case when v_existing.email is null then 'access_grant' else 'access_update' end,
    'admin_whitelist_emails',
    v_email || case when coalesce(p_is_owner, false) then ' (owner)' else '' end
  );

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

  insert into public.audit_logs (actor_id, action, table_name, record_id)
  values (
    public.safe_auth_uid(),
    'access_revoke',
    'admin_whitelist_emails',
    v_email || case when coalesce(v_target.is_owner, false) then ' (owner)' else '' end
  );

  return jsonb_build_object('ok', true, 'removed', v_email);
end;
$$;

revoke all on function public.admin_save_access(text, text, text, boolean, jsonb) from public, anon;
grant execute on function public.admin_save_access(text, text, text, boolean, jsonb) to authenticated;
revoke all on function public.admin_delete_access(text) from public, anon;
grant execute on function public.admin_delete_access(text) to authenticated;
