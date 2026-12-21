-- Fix 3 live Supabase sync & privacy gaps in one safe, idempotent migration:
-- 1. Expose page_visibility, leaderboard_enabled, home_tracks, events_placeholder, and team_page
--    on public_site_settings (keeps member_badge_passcodes strictly private).
-- 2. Drop row-level public read on easter_egg_participants (prevents anon from querying roll_number/full_name/hunt_points)
--    and replace with SECURITY DEFINER RPC get_easter_egg_wheel_numbers() returning ONLY wheel_number.
-- 3. Ensure public_resource_list exposes Phase 2 freshness columns (review_status, last_verified_at, updated_at).

-- ── 1. public_site_settings allowlist ──
drop policy if exists "public_read_site_settings" on public.site_settings;
create policy "public_read_site_settings" on public.site_settings
  for select to anon, authenticated
  using (key in (
    'social_links', 'contact_email', 'secondary_contact_email',
    'community_intro', 'homepage_copy', 'brand_logo_url',
    'announcement_bar', 'event_categories', 'member_profile_overrides',
    'page_visibility', 'leaderboard_enabled', 'home_tracks',
    'events_placeholder', 'team_page'
  ));

drop view if exists public.public_site_settings;
create view public.public_site_settings with (security_invoker = true) as
  select key, value from public.site_settings
  where key in (
    'social_links', 'contact_email', 'secondary_contact_email',
    'community_intro', 'homepage_copy', 'brand_logo_url',
    'announcement_bar', 'event_categories', 'member_profile_overrides',
    'page_visibility', 'leaderboard_enabled', 'home_tracks',
    'events_placeholder', 'team_page'
  );

grant select on public.public_site_settings to anon, authenticated;

-- ── 2. Close easter_egg_participants PII leak ──
drop policy if exists "public_read_wheel_numbers" on public.easter_egg_participants;
drop view if exists public.easter_egg_wheel_numbers;

create or replace function public.get_easter_egg_wheel_numbers()
returns table(wheel_number integer)
language sql
stable
security definer
set search_path = ''
as $$
  select p.wheel_number
  from public.easter_egg_participants p
  where p.wheel_entrant = true
    and p.wheel_number is not null
    and not coalesce(p.has_won, false)
  order by p.wheel_number;
$$;

revoke all on function public.get_easter_egg_wheel_numbers() from public;
grant execute on function public.get_easter_egg_wheel_numbers() to anon, authenticated;

-- ── 3. Expose resource freshness columns on public_resource_list ──
create or replace view public.public_resource_list as
  select
    id,
    kind,
    title,
    description,
    category,
    resource_type,
    image_url,
    destination_url,
    access_type,
    limitations,
    eligibility,
    featured,
    sort_order,
    created_at,
    review_status,
    last_verified_at,
    updated_at
  from public.resources
  where status = 'published';

grant select on public.public_resource_list to anon, authenticated;
