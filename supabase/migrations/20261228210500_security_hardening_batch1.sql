-- ============================================================================
-- Migration: Batch 1 Security Hardening (Live RLS, RBAC, Storage, RPCs)
-- Fixes verified against live Postgres 17.12 (`gdg-sru-website`):
--   1. `certificate-logos` storage policy lacked ANY admin check (CRITICAL)
--   2. Legacy `private.is_admin()` write policies bypassed RBAC on 6 tables
--      + 3 storage buckets (CRITICAL)
--   3. `certificate_configs` lacked `has_perm('certificates')` policy (CRITICAL)
--   4. `site_settings` SELECT policy exposed `member_badge_passcodes` to all
--      whitelisted users (HIGH)
--   5. `public.has_perm('')` failed open on null/empty permission (HIGH)
--   6. `public.has_site_setting_perm()` missing active keys (HIGH)
--   7. `cert_audit_log` regressed to FOR ALL (HIGH)
--   8. `audit_logs` INSERT allowed spoofing another user's `actor_id` (HIGH)
--   9. `activate_certificate_template()` still used raw `auth.uid()` (HIGH)
--  10. 10 admin RPCs checked `is_admin()`/`is_org_admin()` instead of `has_perm()`
--      + `easter_egg_wheel_stop()` lacked `FOR UPDATE` lock (CRITICAL)
--  11. Revoke `EXECUTE` from `PUBLIC, anon` on admin RPCs & trigger functions
--  12. Restrict `allowed_mime_types` on `brand-portal-assets` & `id-card-assets`
--  13. Index `easter_egg_wheel_state(winner_prize_id)` (lint=0001)
--
-- Note: `private.certificate_secret` RLS is intentionally NOT modified here
-- until explicitly approved by the project owner.
-- ============================================================================

begin;

-- 1. Storage: fix `certificate-logos` (CRITICAL — had NO admin check)
drop policy if exists cert_logos_admin on storage.objects;
drop policy if exists cert_logos_select on storage.objects;
drop policy if exists cert_logos_insert on storage.objects;
drop policy if exists cert_logos_update on storage.objects;
drop policy if exists cert_logos_delete on storage.objects;

create policy cert_logos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'certificate-logos' and (select public.has_perm('certificates')));

create policy cert_logos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'certificate-logos' and (select public.has_perm('certificates')));

create policy cert_logos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'certificate-logos' and (select public.has_perm('certificates')))
  with check (bucket_id = 'certificate-logos' and (select public.has_perm('certificates')));

create policy cert_logos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'certificate-logos' and (select public.has_perm('certificates')));

-- 2. Storage: upgrade legacy `private.is_admin()` write policies to RBAC
drop policy if exists event_banners_admin_insert on storage.objects;
drop policy if exists event_banners_admin_update on storage.objects;
drop policy if exists event_banners_admin_delete on storage.objects;

create policy event_banners_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'event-banners' and (select public.has_perm('events')));

create policy event_banners_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'event-banners' and (select public.has_perm('events')))
  with check (bucket_id = 'event-banners' and (select public.has_perm('events')));

create policy event_banners_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'event-banners' and (select public.has_perm('events')));

drop policy if exists resource_files_admin_insert on storage.objects;
drop policy if exists resource_files_admin_update on storage.objects;
drop policy if exists resource_files_admin_delete on storage.objects;

create policy resource_files_admin_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'resource-files' and (select public.has_perm('resources')));

create policy resource_files_admin_update on storage.objects
  for update to authenticated
  using (bucket_id = 'resource-files' and (select public.has_perm('resources')))
  with check (bucket_id = 'resource-files' and (select public.has_perm('resources')));

create policy resource_files_admin_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'resource-files' and (select public.has_perm('resources')));

drop policy if exists site_assets_admin_insert on storage.objects;
drop policy if exists site_assets_admin_update on storage.objects;
drop policy if exists site_assets_admin_delete on storage.objects;

create policy site_assets_admin_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-assets'
    and (
      (select public.has_perm('events'))
      or (select public.has_perm('team'))
      or (select public.has_perm('blog'))
      or (select public.has_perm('projects'))
      or (select public.has_perm('resources'))
      or (select public.has_perm('certificates'))
      or (select public.has_perm('settings'))
    )
  );

create policy site_assets_admin_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'site-assets'
    and (
      (select public.has_perm('events'))
      or (select public.has_perm('team'))
      or (select public.has_perm('blog'))
      or (select public.has_perm('projects'))
      or (select public.has_perm('resources'))
      or (select public.has_perm('certificates'))
      or (select public.has_perm('settings'))
    )
  )
  with check (
    bucket_id = 'site-assets'
    and (
      (select public.has_perm('events'))
      or (select public.has_perm('team'))
      or (select public.has_perm('blog'))
      or (select public.has_perm('projects'))
      or (select public.has_perm('resources'))
      or (select public.has_perm('certificates'))
      or (select public.has_perm('settings'))
    )
  );

create policy site_assets_admin_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'site-assets'
    and (
      (select public.has_perm('events'))
      or (select public.has_perm('team'))
      or (select public.has_perm('blog'))
      or (select public.has_perm('projects'))
      or (select public.has_perm('resources'))
      or (select public.has_perm('certificates'))
      or (select public.has_perm('settings'))
    )
  );

-- 3. Storage: enforce explicit MIME allowlists on private buckets
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id = 'id-card-assets';

update storage.buckets
set allowed_mime_types = array[
  'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml',
  'application/pdf', 'application/json', 'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint', 'text/plain', 'text/css',
  'font/woff2', 'application/font-woff2'
]
where id = 'brand-portal-assets';

-- 4. Fix `public.has_perm(text)` — fail closed on null/empty permission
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
  if p_perm is null or btrim(p_perm) = '' then
    return false;
  end if;

  if v_email is null then
    return false;
  end if;

  select * into v_row
  from public.admin_whitelist_emails w
  where w.email = v_email
  limit 1;

  if not found then
    if exists (select 1 from public.admin_users a where a.user_id::text = coalesce(auth.jwt() ->> 'sub', '')) then
      return true;
    end if;
    return false;
  end if;

  if v_row.is_owner then
    return true;
  end if;

  return coalesce((v_row.permissions ->> p_perm)::boolean, false);
end;
$$;

-- 5. Sync `public.has_site_setting_perm(text)` with active keys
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
    when p_key = 'home_blog_series' then public.has_perm('blog')
    when p_key = 'studio_tools' then public.has_perm('brand_portal_manage')
    when p_key in ('events_placeholder', 'event_categories') then public.has_perm('events')
    when p_key = 'leaderboard_enabled' then public.has_perm('leaderboard')
    else false
  end;
$$;

-- 6. Drop legacy `private.is_admin()` bypass policies (fixes RBAC bypass & duplicate policies)
drop policy if exists settings_admin_insert on public.site_settings;
drop policy if exists settings_admin_update on public.site_settings;
drop policy if exists settings_admin_delete on public.site_settings;
drop policy if exists settings_public_allowlist_read on public.site_settings;

-- Tighten site_settings SELECT so private keys (e.g. member_badge_passcodes) are not exposed to all admins
drop policy if exists rbac_site_settings_select on public.site_settings;
create policy rbac_site_settings_select on public.site_settings
  for select to authenticated
  using ((select public.has_site_setting_perm(key)));

drop policy if exists team_admin_insert on public.team_members;
drop policy if exists team_admin_update on public.team_members;
drop policy if exists team_admin_delete on public.team_members;

drop policy if exists periods_admin_insert on public.leaderboard_periods;
drop policy if exists periods_admin_update on public.leaderboard_periods;
drop policy if exists periods_admin_delete on public.leaderboard_periods;

drop policy if exists sponsored_admin_insert on public.sponsored_leaderboards;
drop policy if exists sponsored_admin_update on public.sponsored_leaderboards;
drop policy if exists sponsored_admin_delete on public.sponsored_leaderboards;

drop policy if exists sponsored_entries_admin_insert on public.sponsored_leaderboard_entries;
drop policy if exists sponsored_entries_admin_update on public.sponsored_leaderboard_entries;
drop policy if exists sponsored_entries_admin_delete on public.sponsored_leaderboard_entries;

drop policy if exists templates_admin_all on public.certificate_templates;

drop policy if exists certificate_configs_admin_all on public.certificate_configs;
drop policy if exists cert_configs_admin_all on public.certificate_configs;
drop policy if exists rbac_certificate_configs_all on public.certificate_configs;
create policy rbac_certificate_configs_all on public.certificate_configs
  for all to authenticated
  using ((select public.has_perm('certificates')))
  with check ((select public.has_perm('certificates')));

-- 7. Restore read-only `cert_audit_log` & prevent actor spoofing on `audit_logs`
drop policy if exists rbac_cert_audit_log_all on public.cert_audit_log;
drop policy if exists cert_audit_log_select on public.cert_audit_log;
create policy cert_audit_log_select on public.cert_audit_log
  for select to authenticated
  using ((select public.has_perm('certificates')));
revoke insert, update, delete on public.cert_audit_log from anon, authenticated;

drop policy if exists rbac_audit_logs_insert on public.audit_logs;
create policy rbac_audit_logs_insert on public.audit_logs
  for insert to authenticated
  with check (
    (select public.is_admin())
    and (actor_id is null or actor_id = public.safe_auth_uid())
  );

-- 8. Fix `activate_certificate_template` (was raw `auth.uid()` + `private.is_admin()`)
create or replace function public.activate_certificate_template(p_template_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_perm('certificates') then
    raise exception 'Certificates permission required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('gdg-sru-certificate-template-activation'));
  if not exists (select 1 from public.certificate_templates where id = p_template_id) then
    raise exception 'Template not found' using errcode = '22023';
  end if;
  update public.certificate_templates set is_active = false where is_active = true and id <> p_template_id;
  update public.certificate_templates set is_active = true, updated_at = now() where id = p_template_id;
end;
$$;

-- 9. Upgrade all 10 RBAC-bypassing admin RPCs to exact `has_perm(...)` checks + lock fix
create or replace function public.import_attendance_roster(p_event_id uuid, p_rows jsonb, p_replace boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_added int := 0;
  v_updated int := 0;
  v_removed int := 0;
  v_row jsonb;
  v_purge timestamptz;
begin
  if not public.has_perm('attendance') then
    raise exception 'Access denied: Attendance permission required' using errcode = '42501';
  end if;

  if jsonb_typeof(p_rows) <> 'array' then
    raise exception 'p_rows must be a JSON array' using errcode = '22023';
  end if;

  if jsonb_array_length(p_rows) > 5000 then
    raise exception 'Too many rows in a single import (max 5000)' using errcode = '22023';
  end if;

  select purge_at into v_purge from public.event_certificates where event_id = p_event_id;
  if v_purge is null then
    v_purge := now() + interval '1 year';
  end if;

  if p_replace then
    delete from public.attendance_records where event_id = p_event_id;
    get diagnostics v_removed = row_count;
  end if;

  for v_row in select * from jsonb_array_elements(p_rows) loop
    declare
      v_name text := btrim(coalesce(v_row->>'attendee_name', ''));
      v_roll text := nullif(btrim(v_row->>'roll_no'), '');
      v_email text := nullif(lower(btrim(v_row->>'attendee_email')), '');
      v_status text := coalesce(nullif(btrim(v_row->>'attendance_status'), ''), 'attended');
      v_existing_id uuid := null;
    begin
      if v_name = '' then
        continue;
      end if;
      if v_status not in ('attended', 'registered', 'absent', 'excused') then
        v_status := 'attended';
      end if;

      if v_roll is not null then
        select id into v_existing_id from public.attendance_records
         where event_id = p_event_id and roll_norm = upper(regexp_replace(v_roll, '\s+', '', 'g'))
         limit 1;
      elsif v_email is not null then
        select id into v_existing_id from public.attendance_records
         where event_id = p_event_id and email_norm = v_email
         limit 1;
      else
        select id into v_existing_id from public.attendance_records
         where event_id = p_event_id and name_norm = lower(regexp_replace(v_name, '\s+', ' ', 'g'))
         limit 1;
      end if;

      if v_existing_id is not null then
        update public.attendance_records
           set attendee_name = v_name,
               roll_no = coalesce(v_roll, roll_no),
               attendee_email = coalesce(v_email, attendee_email),
               attendance_status = v_status,
               purge_at = v_purge
         where id = v_existing_id;
        v_updated := v_updated + 1;
      else
        insert into public.attendance_records (
          event_id, attendee_name, roll_no, attendee_email, attendance_status, purge_at
        ) values (
          p_event_id, v_name, v_roll, v_email, v_status, v_purge
        );
        v_added := v_added + 1;
      end if;
    end;
  end loop;

  return jsonb_build_object('added', v_added, 'updated', v_updated, 'removed', v_removed);
end;
$$;

create or replace function public.admin_check_in_registration(p_event_id uuid, p_ticket_or_reg_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg public.event_registrations%rowtype;
  v_token text := btrim(coalesce(p_ticket_or_reg_id, ''));
  v_already boolean := false;
  v_att_id uuid;
begin
  if not public.has_perm('registrations') then
    raise exception 'Registrations permission required' using errcode = '42501';
  end if;

  select * into v_reg
  from public.event_registrations
  where event_id = p_event_id
    and status <> 'cancelled'
    and (ticket_code = upper(v_token) or id::text = v_token)
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'No active registration found for this pass code.');
  end if;

  v_already := v_reg.checked_in;

  update public.event_registrations
  set checked_in = true,
      checked_in_at = coalesce(checked_in_at, now())
  where id = v_reg.id;

  if v_reg.roll_no is not null then
    select id into v_att_id from public.attendance_records
    where event_id = p_event_id and upper(regexp_replace(coalesce(roll_no, ''), '\s+', '', 'g')) = upper(regexp_replace(v_reg.roll_no, '\s+', '', 'g'))
    limit 1;
  end if;

  if v_att_id is null then
    select id into v_att_id from public.attendance_records
    where event_id = p_event_id and lower(btrim(coalesce(attendee_email, ''))) = lower(btrim(v_reg.attendee_email))
    limit 1;
  end if;

  if v_att_id is not null then
    update public.attendance_records
    set attendee_name = v_reg.attendee_name,
        roll_no = coalesce(v_reg.roll_no, roll_no),
        attendee_email = coalesce(lower(btrim(v_reg.attendee_email)), attendee_email),
        attendance_status = 'attended'
    where id = v_att_id;
  else
    insert into public.attendance_records (
      event_id, attendee_name, roll_no, attendee_email, attendance_status
    ) values (
      p_event_id, v_reg.attendee_name, v_reg.roll_no, lower(btrim(v_reg.attendee_email)), 'attended'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'already_checked_in', v_already,
    'registration_id', v_reg.id,
    'ticket_code', v_reg.ticket_code,
    'attendee_name', v_reg.attendee_name,
    'roll_no', v_reg.roll_no,
    'attendee_email', v_reg.attendee_email
  );
end;
$$;

create or replace function public.sync_registrations_to_attendance(p_event_id uuid, p_only_checked_in boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg public.event_registrations%rowtype;
  v_att_id uuid;
  v_synced integer := 0;
begin
  if not (public.has_perm('registrations') or public.has_perm('attendance')) then
    raise exception 'Registrations or Attendance permission required' using errcode = '42501';
  end if;

  for v_reg in
    select * from public.event_registrations
    where event_id = p_event_id
      and status = 'confirmed'
      and (not coalesce(p_only_checked_in, false) or checked_in = true)
  loop
    v_att_id := null;

    if v_reg.roll_no is not null then
      select id into v_att_id from public.attendance_records
      where event_id = p_event_id and upper(regexp_replace(coalesce(roll_no, ''), '\s+', '', 'g')) = upper(regexp_replace(v_reg.roll_no, '\s+', '', 'g'))
      limit 1;
    end if;

    if v_att_id is null then
      select id into v_att_id from public.attendance_records
      where event_id = p_event_id and lower(btrim(coalesce(attendee_email, ''))) = lower(btrim(v_reg.attendee_email))
      limit 1;
    end if;

    if v_att_id is not null then
      update public.attendance_records
      set attendee_name = v_reg.attendee_name,
          roll_no = coalesce(v_reg.roll_no, roll_no),
          attendee_email = coalesce(lower(btrim(v_reg.attendee_email)), attendee_email),
          attendance_status = 'attended'
      where id = v_att_id;
    else
      insert into public.attendance_records (
        event_id, attendee_name, roll_no, attendee_email, attendance_status
      ) values (
        p_event_id, v_reg.attendee_name, v_reg.roll_no, lower(btrim(v_reg.attendee_email)), 'attended'
      );
    end if;

    v_synced := v_synced + 1;
  end loop;

  return jsonb_build_object('ok', true, 'synced', v_synced);
end;
$$;

create or replace function public.easter_egg_wheel_stop()
returns table(winner_number integer, prize_title text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state  public.easter_egg_wheel_state%rowtype;
  v_number integer;
  v_prize  public.easter_egg_prizes%rowtype;
begin
  if not public.has_perm('easter_eggs') then
    raise exception 'Easter Egg Hunt permission required' using errcode = '42501';
  end if;

  select * into v_state from public.easter_egg_wheel_state where id = 1 for update;
  if not found or v_state.status <> 'rolling' then
    raise exception 'The wheel is not spinning';
  end if;

  select * into v_prize
  from public.easter_egg_prizes
  where status = 'available'
  order by position, created_at
  limit 1
  for update;
  if not found then
    raise exception 'No prizes left';
  end if;

  select p.wheel_number into v_number
  from public.easter_egg_participants p
  where p.wheel_entrant and p.wheel_number is not null and not p.has_won
  order by random()
  limit 1;
  if v_number is null then
    raise exception 'No entrants left in the draw';
  end if;

  update public.easter_egg_participants
     set has_won = true, updated_at = now()
   where wheel_number = v_number;

  update public.easter_egg_prizes
     set status = 'won', won_by_number = v_number, won_at = now()
   where id = v_prize.id;

  update public.easter_egg_wheel_state
     set status = 'stopped',
         winner_number = v_number,
         winner_prize_id = v_prize.id,
         winner_prize_title = v_prize.title,
         updated_at = now()
   where id = 1;

  return query select v_number, v_prize.title;
end;
$$;

create or replace function public.easter_egg_wheel_redraw()
returns table(released_number integer, released_prize text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_state public.easter_egg_wheel_state%rowtype;
begin
  if not public.has_perm('easter_eggs') then
    raise exception 'Easter Egg Hunt permission required' using errcode = '42501';
  end if;

  select * into v_state from public.easter_egg_wheel_state where id = 1 for update;
  if not found or v_state.status <> 'stopped' or v_state.winner_number is null then
    raise exception 'There is no winner to release';
  end if;

  update public.easter_egg_participants
     set has_won = false, updated_at = now()
   where wheel_number = v_state.winner_number;

  if v_state.winner_prize_id is not null then
    update public.easter_egg_prizes
       set status = 'available', won_by_number = null, won_at = null
     where id = v_state.winner_prize_id;
  end if;

  update public.easter_egg_wheel_state
     set status = 'idle', started_at = null, winner_number = null,
         winner_prize_id = null, winner_prize_title = null, updated_at = now()
   where id = 1;

  return query select v_state.winner_number, v_state.winner_prize_title;
end;
$$;

create or replace function public.easter_egg_wheel_reset()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_perm('easter_eggs') then
    raise exception 'Easter Egg Hunt permission required' using errcode = '42501';
  end if;
  update public.easter_egg_wheel_state
     set status = 'idle', started_at = null, winner_number = null,
         winner_prize_id = null, winner_prize_title = null, updated_at = now()
   where id = 1;
end;
$$;

create or replace function public.admin_set_member_hidden(p_handle text, p_hidden boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_perm('member_profiles') then
    raise exception 'Member profiles permission required' using errcode = '42501';
  end if;
  update public.member_profiles
     set hidden = coalesce(p_hidden, false), updated_at = now()
   where handle = lower(btrim(coalesce(p_handle, '')));
  if not found then raise exception 'No member with that handle'; end if;
end;
$$;

create or replace function public.admin_delete_member_profile(p_handle text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_perm('member_profiles') then
    raise exception 'Member profiles permission required' using errcode = '42501';
  end if;
  delete from public.member_profiles where handle = lower(btrim(coalesce(p_handle, '')));
  if not found then raise exception 'No member with that handle'; end if;
end;
$$;

create or replace function public.admin_update_member_profile(
  p_handle text,
  p_name text default null,
  p_dept text default null,
  p_cohort text default null,
  p_avatar text default null,
  p_theme text default null,
  p_bio text default null,
  p_skills text[] default null,
  p_achievement_text text default null,
  p_achievement_icon text default null,
  p_hidden boolean default false
)
returns table(
  handle text, name text, department text, cohort text, avatar text, theme text,
  bio text, skills text[], achievement_text text, achievement_icon text,
  hidden boolean, updated_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_h text := lower(btrim(coalesce(p_handle, '')));
begin
  if not public.has_perm('member_profiles') then
    raise exception 'Member profiles permission required' using errcode = '42501';
  end if;
  if v_h !~ '^[a-z0-9_-]{2,32}$' then raise exception 'Invalid handle'; end if;

  insert into public.member_profiles (
    handle, email_hash, name, department, cohort, avatar, theme, bio, skills,
    achievement_text, achievement_icon, hidden, updated_at
  ) values (
    v_h,
    coalesce((select email_hash from public.member_profiles where handle = v_h), 'manual_' || v_h),
    p_name, p_dept, p_cohort,
    coalesce(p_avatar, 'avatar-01'),
    coalesce(p_theme, 'google-blue'),
    p_bio, coalesce(p_skills, '{}'::text[]),
    p_achievement_text, p_achievement_icon,
    coalesce(p_hidden, false), now()
  )
  on conflict (handle) do update set
    name = coalesce(excluded.name, member_profiles.name),
    department = coalesce(excluded.department, member_profiles.department),
    cohort = coalesce(excluded.cohort, member_profiles.cohort),
    avatar = coalesce(excluded.avatar, member_profiles.avatar),
    theme = coalesce(excluded.theme, member_profiles.theme),
    bio = excluded.bio,
    skills = coalesce(excluded.skills, member_profiles.skills),
    achievement_text = excluded.achievement_text,
    achievement_icon = excluded.achievement_icon,
    hidden = coalesce(excluded.hidden, member_profiles.hidden),
    updated_at = now();

  return query
  select m.handle, m.name, m.department, m.cohort, m.avatar, m.theme, m.bio,
         m.skills, m.achievement_text, m.achievement_icon, m.hidden, m.updated_at
  from public.member_profiles m
  where m.handle = v_h;
end;
$$;

create or replace function public.admin_member_overview()
returns table(
  handle text, name text, dept text, cohort text, avatar text, theme text,
  bio text, skills text[], achieve_text text, achieve_icon text, hidden boolean,
  points integer, activities integer, workshops integer, updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.has_perm('member_profiles') then
    raise exception 'Member profiles permission required' using errcode = '42501';
  end if;
  return query
  select m.handle, m.name, m.department, m.cohort, m.avatar, m.theme, m.bio,
         m.skills, m.achievement_text, m.achievement_icon, m.hidden,
         coalesce((select sum(cp.points) from public.community_points cp
                    where cp.email_hash = m.email_hash and cp.verified = true), 0)::integer,
         (select count(*) from public.community_points cp
           where cp.email_hash = m.email_hash and cp.verified = true)::integer,
         (select count(distinct a.event_id)
            from public.attendance_records a
            join public.events e on e.id = a.event_id and e.status in ('published', 'archived')
            join public.certificate_configs c on c.event_id = e.id and c.enabled = true
           where a.attendance_status = 'attended'
             and ((m.roll_norm is not null and private.norm_roll(a.roll_no) = m.roll_norm)
               or encode(extensions.digest(lower(btrim(coalesce(a.attendee_email, ''))), 'sha256'), 'hex') = m.email_hash)
         )::integer,
         m.updated_at
  from public.member_profiles m
  order by m.handle;
end;
$$;

-- 10. Revoke `EXECUTE` from PUBLIC & anon on admin RPCs and trigger functions (lint=0028)
revoke execute on function public.admin_check_in_registration(uuid, text) from public, anon;
revoke execute on function public.sync_registrations_to_attendance(uuid, boolean) from public, anon;
revoke execute on function public.import_attendance_roster(uuid, jsonb, boolean) from public, anon;
revoke execute on function public.activate_certificate_template(uuid) from public, anon;
revoke execute on function public.easter_egg_wheel_stop() from public, anon;
revoke execute on function public.easter_egg_wheel_redraw() from public, anon;
revoke execute on function public.easter_egg_wheel_reset() from public, anon;
revoke execute on function public.admin_set_member_hidden(text, boolean) from public, anon;
revoke execute on function public.admin_delete_member_profile(text) from public, anon;
revoke execute on function public.admin_update_member_profile(text, text, text, text, text, text, text, text[], text, text, boolean) from public, anon;
revoke execute on function public.admin_member_overview() from public, anon;

grant execute on function public.admin_check_in_registration(uuid, text) to authenticated;
grant execute on function public.sync_registrations_to_attendance(uuid, boolean) to authenticated;
grant execute on function public.import_attendance_roster(uuid, jsonb, boolean) to authenticated;
grant execute on function public.activate_certificate_template(uuid) to authenticated;
grant execute on function public.easter_egg_wheel_stop() to authenticated;
grant execute on function public.easter_egg_wheel_redraw() to authenticated;
grant execute on function public.easter_egg_wheel_reset() to authenticated;
grant execute on function public.admin_set_member_hidden(text, boolean) to authenticated;
grant execute on function public.admin_delete_member_profile(text) to authenticated;
grant execute on function public.admin_update_member_profile(text, text, text, text, text, text, text, text[], text, text, boolean) to authenticated;
grant execute on function public.admin_member_overview() to authenticated;

revoke execute on function public.attendance_set_purge() from public, anon, authenticated;
revoke execute on function public.cert_audit() from public, anon, authenticated;
revoke execute on function public.ec_after_write() from public, anon, authenticated;
revoke execute on function public.ec_before_write() from public, anon, authenticated;
revoke execute on function public.ensure_event_certificate() from public, anon, authenticated;
revoke execute on function public.receipt_status_stamp() from public, anon, authenticated;

-- 11. Covering index for unindexed foreign key (lint=0001)
create index if not exists easter_egg_wheel_state_winner_prize_id_idx
  on public.easter_egg_wheel_state (winner_prize_id);

commit;

notify pgrst, 'reload schema';
