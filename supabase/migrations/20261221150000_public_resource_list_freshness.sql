-- Expose Phase 2 resource freshness columns on public_resource_list
-- Safe & idempotent: keeps all existing columns in the same order and appends review_status, last_verified_at, updated_at.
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
