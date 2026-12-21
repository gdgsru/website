-- ============================================================================
-- Migration: Auth0 + Supabase Third-Party Auth (Whitelist-Only Mission Control)
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Why this migration is safe for Auth0:
--   - Existing public.admin_users.user_id is type UUID (Supabase Auth users).
--   - Auth0 user IDs (`sub`) are text strings like `auth0|...` or `google-oauth2|...`.
--   - Updating public.is_admin() / public.is_org_admin() to compare `sub` as TEXT
--     AND verified top-level JWT email against public.admin_whitelist_emails
--     prevents `22P02 invalid input syntax for type uuid` while keeping RLS strict.
-- ============================================================================

begin;

create table if not exists public.admin_whitelist_emails (
  email text primary key check (email = lower(btrim(email)) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
  note text,
  added_at timestamptz not null default now(),
  added_by text
);

alter table public.admin_whitelist_emails enable row level security;

revoke all on table public.admin_whitelist_emails from anon, public;
grant select, insert, update, delete on table public.admin_whitelist_emails to authenticated;

drop policy if exists admin_whitelist_admin_all on public.admin_whitelist_emails;
create policy admin_whitelist_admin_all on public.admin_whitelist_emails
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Backfill existing admin_users emails so current organizers stay whitelisted
insert into public.admin_whitelist_emails (email, note)
select lower(btrim(email)), 'Backfilled from admin_users'
from public.admin_users
where email is not null and btrim(email) <> ''
on conflict (email) do nothing;

-- Safe UUID-or-Auth0 admin check (never throws 22P02 on Auth0 text `sub` claims)
create or replace function public.is_admin()
returns boolean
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
begin
  if v_sub is null or v_role <> 'authenticated' then
    return false;
  end if;

  -- 1. Existing Supabase Auth UUID allowlist match (safe text comparison)
  if exists (
    select 1 from public.admin_users a
    where a.user_id::text = v_sub
  ) then
    return true;
  end if;

  -- 2. Auth0 / OIDC verified top-level email match against whitelist table
  if v_email <> '' and v_verified and exists (
    select 1 from public.admin_whitelist_emails w
    where w.email = v_email
  ) then
    return true;
  end if;

  -- 3. Supabase Auth user whose authoritative auth.users.email_confirmed_at is set
  if v_email <> '' and v_sub ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    if exists (
      select 1
      from auth.users u
      join public.admin_whitelist_emails w on w.email = lower(btrim(u.email))
      where u.id = v_sub::uuid
        and u.email_confirmed_at is not null
    ) then
      return true;
    end if;
  end if;

  return false;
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

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.is_org_admin() from public, anon;
grant execute on function public.is_org_admin() to authenticated;

-- Mission Control login gate RPC (works for both Auth0 JWTs and Supabase JWTs)
create or replace function public.verify_and_link_admin()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_jwt jsonb := coalesce(auth.jwt(), '{}'::jsonb);
  v_sub text := nullif(v_jwt ->> 'sub', '');
  v_email text := lower(btrim(coalesce(v_jwt ->> 'email', '')));
  v_is_uuid boolean := v_sub ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if v_sub is null then
    return jsonb_build_object('allowed', false, 'reason', 'UNAUTHENTICATED');
  end if;

  if not public.is_admin() then
    return jsonb_build_object('allowed', false, 'reason', 'NOT_WHITELISTED', 'email', v_email);
  end if;

  -- Link Supabase UUID accounts into admin_users for convenience
  if v_is_uuid and v_email <> '' then
    insert into public.admin_users (user_id, email)
    values (v_sub::uuid, v_email)
    on conflict (user_id) do update set email = excluded.email;
  end if;

  return jsonb_build_object(
    'allowed', true,
    'email', v_email,
    'provider', case when v_is_uuid then 'supabase' else 'auth0' end
  );
end;
$$;

revoke all on function public.verify_and_link_admin() from public, anon;
grant execute on function public.verify_and_link_admin() to authenticated;

commit;

-- To whitelist an organizer email (works for Auth0 Google/Email & Supabase Auth):
-- insert into public.admin_whitelist_emails (email, note)
-- values ('organizer@sru.edu.in', 'Core Lead')
-- on conflict (email) do nothing;
