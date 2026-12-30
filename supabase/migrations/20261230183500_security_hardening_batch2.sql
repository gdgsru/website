-- Batch 2 SQL Hardening Migration (Re-Audit 2026-12-30)
-- Verified against live pg_proc / pg_catalog definitions on isfhqbytrbilceqddnll.
-- Run in Supabase SQL Editor after 20261230183000_fix_whitelist_privilege_escalation.sql.
-- Addresses: H-12 (purge_expired_certificate_data + search_path = ''),
-- H-13 (URL CHECK constraints), L-23 (revoke trigger functions),
-- L-24 (id_cards CHECKs), L-30 (explicit discord_preview in has_site_setting_perm).

-- 1. H-12: Preserve ALL live purge logic AND collect/clear private 'certificate-logos:'
--    paths from public.certificate_configs.fields->'signatories' for expired events,
--    with set search_path = ''.
create or replace function public.purge_expired_certificate_data()
returns setof text
language plpgsql
security definer
set search_path = ''
as $$
declare
  files text[];
begin
  select coalesce(array_agg(f), '{}') into files from (
    select p.logo_path as f
      from public.event_partners p
      join public.event_certificates ec on ec.event_id = p.event_id
     where ec.purge_at < now() and p.logo_path is not null
    union all
    select s ->> 'image_path'
      from public.event_certificates ec, jsonb_array_elements(coalesce(ec.signatories, '[]'::jsonb)) s
     where ec.purge_at < now() and coalesce(s ->> 'image_path', '') <> ''
    union all
    select regexp_replace(btrim(coalesce(s ->> 'path', s ->> 'img', '')), '^certificate-logos:/?', '')
      from public.certificate_configs cc
      join public.event_certificates ec on ec.event_id = cc.event_id
      cross join lateral jsonb_array_elements(
        case when jsonb_typeof(cc.fields -> 'signatories') = 'array' then cc.fields -> 'signatories' else '[]'::jsonb end
      ) s
     where ec.purge_at < now()
       and coalesce(s ->> 'path', s ->> 'img', '') like 'certificate-logos:%'
       and coalesce(s ->> 'path', s ->> 'img', '') not like '%..%'
  ) x
  where nullif(btrim(x.f), '') is not null;

  delete from public.attendance_records where purge_at < now();
  delete from public.credential_receipts where purge_at < now();
  delete from public.event_partners p using public.event_certificates ec
   where p.event_id = ec.event_id and ec.purge_at < now();
  update public.event_certificates
     set signatories = '[]'::jsonb, claims_enabled = false
   where purge_at < now() and (claims_enabled or jsonb_array_length(coalesce(signatories, '[]'::jsonb)) > 0);
  update public.certificate_configs cc
     set fields = jsonb_set(coalesce(cc.fields, '{}'::jsonb), '{signatories}', '[]'::jsonb, true),
         enabled = false,
         updated_at = now()
    from public.event_certificates ec
   where cc.event_id = ec.event_id
     and ec.purge_at < now()
     and (
       cc.enabled
       or (jsonb_typeof(cc.fields -> 'signatories') = 'array' and jsonb_array_length(cc.fields -> 'signatories') > 0)
     );
  delete from public.claim_attempts where created_at < now() - interval '2 days';

  return query select unnest(files);
end;
$$;
revoke all on function public.purge_expired_certificate_data() from public, anon, authenticated;
grant execute on function public.purge_expired_certificate_data() to service_role;

-- 2. H-12: Lock search_path = '' on 5 remaining functions (verified live signatures)
alter function public.ensure_event_certificate() set search_path = '';
alter function public.ec_after_write() set search_path = '';
alter function public.attendance_set_purge() set search_path = '';
alter function public.receipt_status_stamp() set search_path = '';
alter function public.record_community_activity(uuid, text, text, text, text, text) set search_path = '';

-- 3. L-23: Revoke EXECUTE on remaining trigger functions from browser roles
revoke all on function public.partner_limit() from public, anon, authenticated;
revoke all on function public.projects_set_updated_at() from public, anon, authenticated;

-- 4. L-30: Preserve exact live has_site_setting_perm() mapping and add explicit discord_preview
create or replace function public.has_site_setting_perm(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_key is null or btrim(p_key) = '' then false
    when public.has_perm('settings') then true
    when p_key = 'discord_preview' then public.has_perm('settings')
    when p_key = 'announcement_bar' then public.has_perm('announcement')
    when p_key = 'member_profile_overrides' then public.has_perm('member_profiles')
    when p_key like 'member_badge%' then public.has_perm('badges')
    when p_key = 'team_page' then public.has_perm('team')
    when p_key = 'home_blog_series' then public.has_perm('blog')
    when p_key = 'studio_tools' then public.has_perm('brand_portal_manage')
    when p_key in ('events_placeholder', 'event_categories') then public.has_perm('events')
    when p_key = 'leaderboard_enabled' then public.has_perm('leaderboard')
    else false
  end;
$$;

-- 5. H-13 & L-24: Safe HTTPS/HTTP URL CHECK constraints (NOT VALID so existing rows cannot break migration)
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'community_submissions_url_scheme_chk') then
    alter table public.community_submissions
      add constraint community_submissions_url_scheme_chk
      check (url is null or url = '' or url ~* '^https?://') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'community_submissions_repo_scheme_chk') then
    alter table public.community_submissions
      add constraint community_submissions_repo_scheme_chk
      check (repo_url is null or repo_url = '' or repo_url ~* '^https?://') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'resource_link_reports_url_scheme_chk') then
    alter table public.resource_link_reports
      add constraint resource_link_reports_url_scheme_chk
      check (resource_url is null or resource_url = '' or resource_url ~* '^https?://') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_repo_url_scheme_chk') then
    alter table public.projects
      add constraint projects_repo_url_scheme_chk
      check (repo_url is null or repo_url = '' or repo_url ~* '^https?://') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'projects_demo_url_scheme_chk') then
    alter table public.projects
      add constraint projects_demo_url_scheme_chk
      check (demo_url is null or demo_url = '' or demo_url ~* '^https?://') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'id_cards_profile_url_scheme_chk') then
    alter table public.id_cards
      add constraint id_cards_profile_url_scheme_chk
      check (profile_url is null or profile_url = '' or profile_url ~* '^https?://') not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'id_cards_avatar_bounds_chk') then
    alter table public.id_cards
      add constraint id_cards_avatar_bounds_chk
      check (
        (avatar_zoom is null or avatar_zoom between 100 and 260) and
        (avatar_pos_x is null or avatar_pos_x between 0 and 100) and
        (avatar_pos_y is null or avatar_pos_y between 0 and 100)
      ) not valid;
  end if;
end $$;
