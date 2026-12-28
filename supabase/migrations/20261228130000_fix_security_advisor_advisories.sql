-- ============================================================================
-- Migration: Clear Supabase Security Advisor CRITICAL warnings + Auth RLS InitPlan
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Fixes:
--   1. public.public_site_settings  -> security_invoker = true (CRITICAL)
--   2. public.public_resource_list  -> security_invoker = true (CRITICAL)
--   3. public.public_blog_series    -> security_invoker = true (CRITICAL)
--   4. public.admin_users           -> wrap auth.jwt() in (select ...) (InitPlan)
--
-- Safe & idempotent: keeps all existing view columns, RBAC checks, and public reads.
-- ============================================================================

begin;

-- 1. Ensure underlying public SELECT policies exist before switching to security_invoker
drop policy if exists "public_read_site_settings" on public.site_settings;
create policy "public_read_site_settings" on public.site_settings
  for select to anon, authenticated
  using (key in (
    'social_links', 'contact_email', 'secondary_contact_email',
    'community_intro', 'homepage_copy', 'brand_logo_url',
    'announcement_bar', 'event_categories', 'member_profile_overrides',
    'page_visibility', 'leaderboard_enabled', 'home_tracks',
    'events_placeholder', 'team_page', 'home_blog_series', 'discord_preview'
  ));

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'resources' and policyname = 'resources_public_read'
  ) then
    execute $pol$
      create policy resources_public_read on public.resources
        for select to anon, authenticated
        using (status = 'published')
    $pol$;
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'blog_series' and policyname = 'blog_series_public_read'
  ) then
    execute $pol$
      create policy blog_series_public_read on public.blog_series
        for select to anon, authenticated
        using (status = 'published')
    $pol$;
  end if;
end $$;

-- 2. Flip all 3 public views to security_invoker = true (clears all 3 CRITICAL alerts)
alter view if exists public.public_site_settings set (security_invoker = true);
alter view if exists public.public_resource_list set (security_invoker = true);
alter view if exists public.public_blog_series set (security_invoker = true);

grant select on public.public_site_settings to anon, authenticated;
grant select on public.public_resource_list to anon, authenticated;
grant select on public.public_blog_series to anon, authenticated;

-- 3. Fix Auth RLS Initialization Plan warning on public.admin_users
drop policy if exists admin_users_self_read on public.admin_users;
create policy admin_users_self_read on public.admin_users
  for select to authenticated
  using (user_id::text = coalesce((select auth.jwt()) ->> 'sub', ''));

commit;

notify pgrst, 'reload schema';
