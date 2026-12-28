-- ============================================================================
-- Migration: Split Brand Portal view vs manage permissions
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Permissions:
--   - `brand_portal`:        View, download, ZIP export, and use all brand studios
--   - `brand_portal_manage`: Upload, rename, tag, and delete official assets inside
--                            the private `brand-portal-assets` bucket
--   - Owners always pass both checks automatically.
-- ============================================================================

begin;

drop policy if exists "brand_portal_read" on storage.objects;
drop policy if exists "brand_portal_owner_insert" on storage.objects;
drop policy if exists "brand_portal_owner_update" on storage.objects;
drop policy if exists "brand_portal_owner_delete" on storage.objects;

-- Read/sign: Owners, `brand_portal`, or `brand_portal_manage`
create policy "brand_portal_read"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'brand-portal-assets'
    and (public.has_perm('brand_portal') or public.has_perm('brand_portal_manage'))
  );

-- Upload/update/delete: Owners or `brand_portal_manage`
create policy "brand_portal_owner_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'brand-portal-assets'
    and public.has_perm('brand_portal_manage')
  );

create policy "brand_portal_owner_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'brand-portal-assets'
    and public.has_perm('brand_portal_manage')
  )
  with check (
    bucket_id = 'brand-portal-assets'
    and public.has_perm('brand_portal_manage')
  );

create policy "brand_portal_owner_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'brand-portal-assets'
    and public.has_perm('brand_portal_manage')
  );

commit;

notify pgrst, 'reload schema';
