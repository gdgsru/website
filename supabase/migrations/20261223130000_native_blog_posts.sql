-- ============================================================================
-- Migration: Native Blog Posts on GDG SRU
--   - Adds slug, body_md, reading_time_min, published_at to public.blog_entries
--   - Makes external_url optional (for native-first articles)
--   - Backfills unique URL-safe slugs for existing posts
--   - Appends new columns to public.public_blog_list view safely
--
-- Idempotent & safe to run in Supabase Dashboard -> SQL Editor.
-- ============================================================================

begin;

alter table public.blog_entries
  add column if not exists slug text,
  add column if not exists body_md text,
  add column if not exists reading_time_min integer,
  add column if not exists published_at timestamptz;

-- Allow native-only posts without an external redirect URL
alter table public.blog_entries
  alter column external_url drop not null;

-- Add non-negative check on reading_time_min (idempotent)
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'blog_entries_reading_time_chk'
  ) then
    alter table public.blog_entries
      add constraint blog_entries_reading_time_chk
      check (reading_time_min is null or reading_time_min between 1 and 180);
  end if;
end $$;

-- Backfill slugs for existing rows lacking one
update public.blog_entries
set slug = trim(both '-' from regexp_replace(lower(coalesce(title, 'story')), '[^a-z0-9]+', '-', 'g'))
  || '-' || left(id::text, 6)
where slug is null or btrim(slug) = '';

-- Backfill published_at for already-published posts
update public.blog_entries
set published_at = coalesce(published_at, created_at)
where status = 'published' and published_at is null;

create unique index if not exists blog_entries_slug_uniq
  on public.blog_entries (lower(slug))
  where slug is not null and btrim(slug) <> '';

-- Refresh public_blog_list appending new native columns at the end
create or replace view public.public_blog_list with (security_invoker = true) as
  select
    id, title, author, description, image_url, category,
    external_url, series_id, featured, sort_order, created_at,
    slug, body_md, reading_time_min, published_at
  from public.blog_entries
  where status = 'published';

grant select on public.public_blog_list to anon, authenticated;

commit;
