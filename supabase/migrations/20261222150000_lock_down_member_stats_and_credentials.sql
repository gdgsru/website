-- SECURITY HARDENING: Remove attendance history, credential_id, and hidden-handle
-- oracle from public.get_member_stats(text).
--
-- Previously:
--   - Hidden profiles returned {"found": true, "hidden": true} (existence oracle).
--   - Public profiles exposed every attended event along with its credential_id,
--     allowing anyone who knew a handle to enumerate attendance and certificate codes.
--
-- Fix:
--   - Hidden and non-existent handles return the identical {"found": false}.
--   - Visible profiles return only public card fields + aggregate counts
--     (workshops_count, points, activities) and an empty workshops array (zero
--     credential IDs or per-event attendance records exposed anonymously).
--
-- Run in Supabase Dashboard -> SQL Editor -> New Query -> Run.

begin;

drop function if exists public.get_member_stats(text);
create or replace function public.get_member_stats(p_handle text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with m as (
    select *
    from public.member_profiles
    where handle = lower(btrim(coalesce(p_handle, '')))
      and coalesce(hidden, false) = false
  ),
  pts as (
    select
      coalesce(sum(cp.points), 0)::int as total,
      count(cp.id)::int as activities
    from m
    left join public.community_points cp
      on cp.email_hash = m.email_hash and cp.verified = true
  ),
  ws_count as (
    select count(*)::int as total
    from m
    join public.attendance_records a
      on a.attendance_status = 'attended'
     and (
       (m.roll_norm is not null and private.norm_roll(a.roll_no) = m.roll_norm)
       or encode(extensions.digest(lower(btrim(coalesce(a.attendee_email, ''))), 'sha256'), 'hex') = m.email_hash
     )
    join public.events e on e.id = a.event_id and e.status in ('published', 'archived')
    join public.certificate_configs c on c.event_id = e.id and c.enabled = true
  )
  select case
    when not exists (select 1 from m) then jsonb_build_object('found', false)
    else jsonb_build_object(
      'found', true,
      'hidden', false,
      'name', (select name from m),
      'department', (select department from m),
      'cohort', (select cohort from m),
      'avatar', (select avatar from m),
      'theme', (select theme from m),
      'bio', (select bio from m),
      'skills', (select skills from m),
      'achievement_text', (select achievement_text from m),
      'achievement_icon', (select achievement_icon from m),
      'points', (select total from pts),
      'activities', (select activities from pts),
      'workshops_count', (select total from ws_count),
      'workshops', '[]'::jsonb
    )
  end;
$$;

revoke all on function public.get_member_stats(text) from public;
grant execute on function public.get_member_stats(text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
