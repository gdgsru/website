-- ============================================================================
-- Migration: Phase 2 — Resource Freshness, Event Outcome Pages & Project Showcase
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Idempotent & security-advisor compliant (RLS + security_invoker views).
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Content Freshness Indicators on public.resources
-- ----------------------------------------------------------------------------
alter table public.resources
  add column if not exists last_verified_at timestamptz,
  add column if not exists review_status text not null default 'verified';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'resources_review_status_chk'
  ) then
    alter table public.resources
      add constraint resources_review_status_chk
      check (review_status in ('verified', 'needs_review', 'outdated'));
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- 2. Permanent Outcome / Recap Fields on public.events
-- ----------------------------------------------------------------------------
alter table public.events
  add column if not exists recap_summary text,
  add column if not exists attendee_count integer,
  add column if not exists slides_url text,
  add column if not exists recording_url text,
  add column if not exists repo_url text,
  add column if not exists gallery_urls jsonb not null default '[]'::jsonb,
  add column if not exists takeaways jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'events_attendee_count_nonneg'
  ) then
    alter table public.events
      add constraint events_attendee_count_nonneg
      check (attendee_count is null or attendee_count >= 0);
  end if;
end $$;

-- Refresh public_event_list preserving all existing columns + new outcome fields
drop view if exists public.public_event_list cascade;

create view public.public_event_list with (security_invoker = true) as
  select
    id, title, slug, category, summary, description,
    image_url, banner_url, start_at, end_at, timezone,
    event_tier, event_mode, accent_color,
    venue, join_link, online_url,
    speakers, speaker,
    rsvp_url, registration_url, rsvp_platform,
    syllabus_url, discord_channel_url, resource_url,
    calendar_enabled, certificates_ready, program_milestones,
    registration_enabled, max_capacity, custom_questions,
    recap_summary, attendee_count, slides_url, recording_url,
    repo_url, gallery_urls, takeaways,
    featured, pinned_next_session, status, created_at, updated_at
  from public.events
  where status = 'published';

grant select on public.public_event_list to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Project Showcase Table & Public View
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 140),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,100}$'),
  summary text,
  description text,
  tech_stack jsonb not null default '[]'::jsonb,
  team_names text,
  event_id uuid references public.events(id) on delete set null,
  repo_url text,
  demo_url text,
  cover_url text,
  accent_color text not null default 'blue' check (accent_color in ('blue', 'red', 'yellow', 'green')),
  featured boolean not null default false,
  sort_order integer not null default 0,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_status_sort_idx
  on public.projects (status, featured desc, sort_order asc, created_at desc);

create index if not exists projects_event_idx
  on public.projects (event_id)
  where event_id is not null;

alter table public.projects enable row level security;

revoke all on table public.projects from anon;
grant select on table public.projects to anon;
grant select, insert, update, delete on table public.projects to authenticated;

drop policy if exists projects_public_select on public.projects;
drop policy if exists projects_admin_select on public.projects;
drop policy if exists projects_admin_insert on public.projects;
drop policy if exists projects_admin_update on public.projects;
drop policy if exists projects_admin_delete on public.projects;

create policy projects_public_select on public.projects
  for select to anon, authenticated
  using (status = 'published');

create policy projects_admin_select on public.projects
  for select to authenticated
  using (public.is_admin());

create policy projects_admin_insert on public.projects
  for insert to authenticated
  with check (public.is_admin());

create policy projects_admin_update on public.projects
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy projects_admin_delete on public.projects
  for delete to authenticated
  using (public.is_admin());

drop view if exists public.public_projects cascade;

create view public.public_projects with (security_invoker = true) as
  select
    p.id, p.title, p.slug, p.summary, p.description,
    p.tech_stack, p.team_names, p.event_id,
    e.title as event_title, e.slug as event_slug,
    p.repo_url, p.demo_url, p.cover_url,
    p.accent_color, p.featured, p.sort_order,
    p.status, p.created_at, p.updated_at
  from public.projects p
  left join public.events e on e.id = p.event_id and e.status = 'published'
  where p.status = 'published';

grant select on public.public_projects to anon, authenticated;

-- Auto-bump updated_at on projects changes
create or replace function public.projects_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists projects_updated_at_trg on public.projects;
create trigger projects_updated_at_trg
  before update on public.projects
  for each row
  execute function public.projects_set_updated_at();

commit;
