-- ==============================================================================
-- GDG SRU · Database Synchronization & Permission Fix Script
-- ==============================================================================
-- This script synchronizes every piece of content shown on the public site
-- with the Supabase database and Mission Control admin panel.
--
-- What this script does:
-- 1. Creates/replaces `public.is_admin()`, `private.is_admin()`, and `public.is_org_admin()`
--    so all permission checks across the system function properly.
-- 2. Grants execution permissions to anon and authenticated roles.
-- 3. Fixes RLS policies on `blog_series` so queries never throw 401.
-- 4. Recreates public views (`public_blog_series`, `public_blog_list`,
--    `public_resource_list`) cleanly with DROP VIEW CASCADE to avoid 42P16 column ordering errors.
-- 5. Idempotently inserts default Blog Series, Blog Stories, Resources, and
--    Leaderboard periods matching the public site with deterministic UUIDs.
-- 6. Reloads PostgREST schema cache.
-- ==============================================================================

begin;

-- ------------------------------------------------------------------------------
-- 1. Ensure Admin Functions & Permissions Exist
-- ------------------------------------------------------------------------------

-- Ensure schema private exists
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- Ensure public.admin_users table exists
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  created_at timestamptz not null default now()
);

-- Define public.is_admin()
create or replace function public.is_admin()
returns boolean language sql stable security definer
set search_path = public, auth
as $$
  select coalesce(
    (select exists (select 1 from public.admin_users a where a.user_id = auth.uid())),
    false
  );
$$;

-- Define private.is_admin()
create or replace function private.is_admin()
returns boolean language sql stable security definer
set search_path = public, auth
as $$
  select public.is_admin();
$$;

-- Define public.is_org_admin()
create or replace function public.is_org_admin()
returns boolean language sql stable security definer
set search_path = public, auth
as $$
  select public.is_admin();
$$;

-- Grant execution permissions so RLS policy evaluation never fails with 401 or function not found
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;

revoke all on function public.is_org_admin() from public;
grant execute on function public.is_org_admin() to anon, authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 2. Fix Permissions & RLS on blog_series
-- ------------------------------------------------------------------------------

-- Ensure table exists and has RLS enabled
create table if not exists public.blog_series (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  description text not null default '' check (char_length(description) <= 300),
  color text not null default 'b' check (color in ('b', 'g', 'y', 'r')),
  status text not null default 'published' check (status in ('published', 'draft', 'archived')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.blog_series enable row level security;

-- Drop obsolete or broken policies on blog_series
drop policy if exists blog_series_public_read on public.blog_series;
drop policy if exists blog_series_admin_select on public.blog_series;
drop policy if exists blog_series_admin_write on public.blog_series;
drop policy if exists blog_series_admin_all on public.blog_series;
drop policy if exists blog_series_admin_insert on public.blog_series;
drop policy if exists blog_series_admin_update on public.blog_series;
drop policy if exists blog_series_admin_delete on public.blog_series;

-- Allow anon and authenticated to read published series
create policy blog_series_public_read on public.blog_series
  for select to anon, authenticated
  using (status = 'published');

-- Allow authenticated admins to view all series (drafts, published, archived)
create policy blog_series_admin_select on public.blog_series
  for select to authenticated
  using (public.is_admin());

-- Allow authenticated admins full write access (insert, update, delete)
create policy blog_series_admin_write on public.blog_series
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Grant proper table privileges
grant select on public.blog_series to anon;
grant select, insert, update, delete on public.blog_series to authenticated;

-- Ensure series_id foreign key column exists on blog_entries
alter table if exists public.blog_entries
  add column if not exists series_id uuid references public.blog_series(id) on delete set null;

create index if not exists blog_entries_series_idx on public.blog_entries(series_id);

-- ------------------------------------------------------------------------------
-- 3. Views for Public Website (Clean drop & recreation avoids 42P16 column rename errors)
-- ------------------------------------------------------------------------------

drop view if exists public.public_blog_series cascade;
create view public.public_blog_series with (security_invoker = false) as
  select id, title, slug, description, color, sort_order, created_at
  from public.blog_series
  where status = 'published';

grant select on public.public_blog_series to anon, authenticated;

drop view if exists public.public_blog_list cascade;
create view public.public_blog_list with (security_invoker = false) as
  select id, title, author, description, image_url, category, external_url, series_id, featured, sort_order, created_at
  from public.blog_entries
  where status = 'published';

grant select on public.public_blog_list to anon, authenticated;

drop view if exists public.public_resource_list cascade;
create view public.public_resource_list with (security_invoker = false) as
  select id, kind, title, description, category, resource_type, image_url, destination_url, access_type, limitations, eligibility, featured, sort_order, created_at
  from public.resources
  where status = 'published';

grant select on public.public_resource_list to anon, authenticated;

-- ------------------------------------------------------------------------------
-- 4. Seed Default Blog Series (Idempotent)
-- ------------------------------------------------------------------------------

insert into public.blog_series (id, title, slug, description, color, status, sort_order)
values
  (
    '11111111-1111-1111-1111-111111111101',
    'Build in Public',
    'build-in-public',
    'Behind-the-scenes logs of systems, tools, and platforms built by GDG SRU campus members. Code, architecture decisions, and bug-hunting journeys.',
    'b',
    'published',
    1
  ),
  (
    '11111111-1111-1111-1111-111111111102',
    'Cloud & AI Labs',
    'cloud-ai',
    'Step-by-step guides, Google Cloud Study Jam labs, Gemini multimodal prompts, and serverless architectures.',
    'g',
    'published',
    2
  ),
  (
    '11111111-1111-1111-1111-111111111103',
    'Campus Dev Stories & Lessons',
    'campus-stories',
    'Student journeys, hackathon retrospectives, career roadmaps, and lessons picked up while learning in public.',
    'y',
    'published',
    3
  )
on conflict (id) do update set
  title = excluded.title,
  slug = excluded.slug,
  description = excluded.description,
  color = excluded.color,
  status = excluded.status,
  sort_order = excluded.sort_order;

-- ------------------------------------------------------------------------------
-- 5. Seed Default Blog Entries (Idempotent)
-- ------------------------------------------------------------------------------

insert into public.blog_entries (id, series_id, title, author, description, category, external_url, status, featured, sort_order)
values
  (
    '22222222-2222-2222-2222-222222222201',
    '11111111-1111-1111-1111-111111111101',
    'Architecting GDG SRU: From Zero to Cloudflare & Supabase',
    'Narayan Bora',
    'How we designed the modern platform, real-time leaderboard, and service worker shell.',
    'Architecture',
    'https://github.com/gdgsru',
    'published',
    true,
    1
  ),
  (
    '22222222-2222-2222-2222-222222222202',
    '11111111-1111-1111-1111-111111111101',
    'Designing the Dynamic Certificate Studio Engine',
    'Tech Team',
    'Generating cryptographically signed certificates on-the-fly with HTML5 Canvas and QR validation.',
    'Design Systems',
    'https://gdgsru.pages.dev/certificates/',
    'published',
    false,
    2
  ),
  (
    '22222222-2222-2222-2222-222222222203',
    '11111111-1111-1111-1111-111111111101',
    'Offline-First PWA on Campus Wi-Fi',
    'Shivank',
    'Caching core shells and assets so attendees never lose access during workshops.',
    'Web Performance',
    'https://gdgsru.pages.dev/',
    'published',
    false,
    3
  )
on conflict (id) do update set
  series_id = excluded.series_id,
  title = excluded.title,
  author = excluded.author,
  description = excluded.description,
  category = excluded.category,
  external_url = excluded.external_url,
  status = excluded.status,
  featured = excluded.featured,
  sort_order = excluded.sort_order;

-- ------------------------------------------------------------------------------
-- 6. Seed Default Resource Hub Items (Idempotent)
-- ------------------------------------------------------------------------------

insert into public.resources (id, kind, title, description, category, resource_type, destination_url, access_type, limitations, eligibility, status, featured, sort_order)
values
  (
    '33333333-3333-3333-3333-333333333301',
    'external',
    'Google Cloud Skills Boost',
    'Free hands-on labs, Google Cloud training courses, quests, and certification exam prep for students.',
    'Cloud',
    'link',
    'https://www.cloudskillsboost.google/',
    'free_tier',
    'Monthly lab credits apply depending on active community campaigns.',
    'Open to all students with a Google account.',
    'published',
    true,
    1
  ),
  (
    '33333333-3333-3333-3333-333333333302',
    'external',
    'GitHub Student Developer Pack',
    'Free access to the best developer tools, cloud credits, and domain names while you are a student.',
    'Developer Tools',
    'link',
    'https://education.github.com/pack',
    'student_access',
    'Annual student verification required.',
    'Active university email or student ID required.',
    'published',
    true,
    2
  ),
  (
    '33333333-3333-3333-3333-333333333303',
    'external',
    'Google AI Studio & Gemini API',
    'Prototype multimodal generative AI applications with state-of-the-art Gemini models and generate production code.',
    'AI & Machine Learning',
    'link',
    'https://aistudio.google.com/',
    'free_tier',
    'Free tier rate limits apply (up to 15 RPM).',
    'Open to everyone.',
    'published',
    false,
    3
  ),
  (
    '33333333-3333-3333-3333-333333333304',
    'gdg',
    'GDG on Campus SR University Community Hub',
    'Official community chapter portal for RSVPs, upcoming workshops, flagship dev fests, and community updates.',
    'Community',
    'link',
    'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/',
    'free',
    'None.',
    'Open to all SR University students and tech enthusiasts.',
    'published',
    true,
    1
  ),
  (
    '33333333-3333-3333-3333-333333333305',
    'gdg',
    'GDG SRU Open Source Repositories',
    'Official chapter source code, web projects, workshop demo templates, and certificate engine blueprints.',
    'Open Source',
    'link',
    'https://github.com/gdgsru',
    'free',
    'MIT / Apache 2.0 Open Source.',
    'Open to all developers.',
    'published',
    false,
    2
  )
on conflict (id) do update set
  kind = excluded.kind,
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  resource_type = excluded.resource_type,
  destination_url = excluded.destination_url,
  access_type = excluded.access_type,
  limitations = excluded.limitations,
  eligibility = excluded.eligibility,
  status = excluded.status,
  featured = excluded.featured,
  sort_order = excluded.sort_order;

-- ------------------------------------------------------------------------------
-- 7. Seed Default Leaderboard Period (Idempotent)
-- ------------------------------------------------------------------------------

insert into public.leaderboard_periods (id, title, period_type, starts_on, ends_on, enabled, published)
values
  (
    '44444444-4444-4444-4444-444444444401',
    'Academic Year 2026-2027',
    'academic_year',
    '2026-07-01',
    '2027-06-30',
    true,
    true
  )
on conflict (id) do update set
  title = excluded.title,
  period_type = excluded.period_type,
  starts_on = excluded.starts_on,
  ends_on = excluded.ends_on,
  enabled = excluded.enabled,
  published = excluded.published;

commit;

-- ------------------------------------------------------------------------------
-- 8. Reload Schema Cache & Verify Counts
-- ------------------------------------------------------------------------------

notify pgrst, 'reload schema';

select
  (select count(*) from public.blog_series) as total_blog_series,
  (select count(*) from public.blog_entries) as total_blog_entries,
  (select count(*) from public.resources) as total_resources,
  (select count(*) from public.leaderboard_periods) as total_leaderboard_periods;
