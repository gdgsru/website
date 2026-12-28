-- ============================================================================
-- Migration: Clean up duplicate/overlapping permissive policies on public.blog_entries
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Why:
--   Legacy `blog_admin_insert / update / delete` (from full-setup.sql) were not
--   dropped by the RBAC migration, leaving overlapping permissive policies for
--   SELECT, INSERT, UPDATE, and DELETE on `public.blog_entries` (4 Advisor warnings
--   + overly broad write access for admins without the `blog` checkbox).
--
-- Result:
--   Exactly ONE permissive policy per action on `public.blog_entries`:
--     - SELECT: published posts for everyone, OR any post for `has_perm('blog')`
--     - INSERT/UPDATE/DELETE: `has_perm('blog')` only (Owners always pass)
-- ============================================================================

begin;

drop policy if exists blog_public_read on public.blog_entries;
drop policy if exists blog_admin_read on public.blog_entries;
drop policy if exists blog_admin_write on public.blog_entries;
drop policy if exists blog_admin_select on public.blog_entries;
drop policy if exists blog_admin_insert on public.blog_entries;
drop policy if exists blog_admin_update on public.blog_entries;
drop policy if exists blog_admin_delete on public.blog_entries;
drop policy if exists rbac_blog_entries_all on public.blog_entries;
drop policy if exists blog_entries_select on public.blog_entries;
drop policy if exists blog_entries_insert on public.blog_entries;
drop policy if exists blog_entries_update on public.blog_entries;
drop policy if exists blog_entries_delete on public.blog_entries;

create policy blog_entries_select
  on public.blog_entries
  for select
  to anon, authenticated
  using (status = 'published' or (select public.has_perm('blog')));

create policy blog_entries_insert
  on public.blog_entries
  for insert
  to authenticated
  with check ((select public.has_perm('blog')));

create policy blog_entries_update
  on public.blog_entries
  for update
  to authenticated
  using ((select public.has_perm('blog')))
  with check ((select public.has_perm('blog')));

create policy blog_entries_delete
  on public.blog_entries
  for delete
  to authenticated
  using ((select public.has_perm('blog')));

commit;

notify pgrst, 'reload schema';

-- Verify: should list exactly 4 policies (select, insert, update, delete)
select policyname, cmd, roles
from pg_policies
where schemaname = 'public' and tablename = 'blog_entries'
order by cmd, policyname;
