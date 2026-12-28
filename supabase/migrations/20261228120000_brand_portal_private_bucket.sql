-- ============================================================================
-- Migration: Private Supabase Storage Bucket for Brand Asset Portal
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Security model:
--   - Bucket `brand-portal-assets` is PRIVATE (public = false).
--   - Only Owners OR organizers with `permissions.brand_portal = true`
--     in `public.admin_whitelist_emails` can read/sign asset URLs.
--   - Only Owners can upload, replace, or delete files via user JWT
--     (the one-time CLI upload script uses the service_role key).
--   - The ID Card Studio (`data/` uploads/exports) stays completely separate
--     and is NOT uploaded to this bucket.
-- ============================================================================

begin;

-- 1. Create private bucket (50 MB object limit, safe for high-res brand assets)
insert into storage.buckets (id, name, public, file_size_limit)
values ('brand-portal-assets', 'brand-portal-assets', false, 52428800)
on conflict (id) do update
  set public = false,
      file_size_limit = 52428800;

-- 2. Drop old policies if re-running
drop policy if exists "brand_portal_read" on storage.objects;
drop policy if exists "brand_portal_owner_insert" on storage.objects;
drop policy if exists "brand_portal_owner_update" on storage.objects;
drop policy if exists "brand_portal_owner_delete" on storage.objects;

-- 3. Strict SELECT policy: only Owners or users with `brand_portal` checked
create policy "brand_portal_read"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'brand-portal-assets'
    and public.has_perm('brand_portal')
  );

-- 4. Strict write policies: Owners only
create policy "brand_portal_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'brand-portal-assets'
    and public.is_owner()
  );

create policy "brand_portal_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'brand-portal-assets'
    and public.is_owner()
  )
  with check (
    bucket_id = 'brand-portal-assets'
    and public.is_owner()
  );

create policy "brand_portal_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'brand-portal-assets'
    and public.is_owner()
  );

-- 5. Keep existing Owners unlocked; explicit opt-in for all other organizers.
-- (Owners automatically return true from public.has_perm('brand_portal').)

commit;

notify pgrst, 'reload schema';
