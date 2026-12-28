-- ============================================================================
-- Migration: Separate Private ID Card Portal (`public.id_cards` + `id-card-assets`)
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- Security model:
--   - Completely separate from the Brand Asset Portal (`brand_portal`).
--   - Only Owners OR organizers with `permissions.id_studio = true` in
--     `public.admin_whitelist_emails` can read, create, edit, delete, or sign
--     photos/exports in the private `id-card-assets` bucket.
--   - Zero duplicate permissive policies (1 policy per action).
-- ============================================================================

begin;

create table if not exists public.id_cards (
  id uuid primary key default gen_random_uuid(),
  full_name text not null default '',
  front_role text not null default '',
  department text not null default '',
  back_title text not null default 'Core Team',
  node text not null default 'SR University',
  term text not null default '2026',
  access_badge text not null default 'MEMBER',
  org_name text not null default 'GDG on Campus',
  org_subline text not null default 'SR University',
  mission_line text not null default '#GDGOnCampus',
  return_address text not null default 'gdg@sru.edu.in · gdgsru.pages.dev',
  theme text not null default 'gdg-on-campus',
  domains jsonb not null default '["web","android","cloud","aiml"]'::jsonb,
  github text not null default '',
  linkedin text not null default '',
  discord text not null default '',
  email text not null default '',
  profile_url text not null default 'https://gdgsru.pages.dev',
  avatar_path text,
  avatar_zoom integer not null default 100,
  avatar_pos_x integer not null default 50,
  avatar_pos_y integer not null default 32,
  card_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.id_cards enable row level security;

drop policy if exists id_cards_select on public.id_cards;
drop policy if exists id_cards_insert on public.id_cards;
drop policy if exists id_cards_update on public.id_cards;
drop policy if exists id_cards_delete on public.id_cards;

create policy id_cards_select on public.id_cards
  for select to authenticated
  using ((select public.has_perm('id_studio')));

create policy id_cards_insert on public.id_cards
  for insert to authenticated
  with check ((select public.has_perm('id_studio')));

create policy id_cards_update on public.id_cards
  for update to authenticated
  using ((select public.has_perm('id_studio')))
  with check ((select public.has_perm('id_studio')));

create policy id_cards_delete on public.id_cards
  for delete to authenticated
  using ((select public.has_perm('id_studio')));

grant select, insert, update, delete on public.id_cards to authenticated;

-- Private storage bucket for member ID card photos & exports
insert into storage.buckets (id, name, public, file_size_limit)
values ('id-card-assets', 'id-card-assets', false, 15728640)
on conflict (id) do update
  set public = false,
      file_size_limit = 15728640;

drop policy if exists "id_cards_storage_select" on storage.objects;
drop policy if exists "id_cards_storage_insert" on storage.objects;
drop policy if exists "id_cards_storage_update" on storage.objects;
drop policy if exists "id_cards_storage_delete" on storage.objects;

create policy "id_cards_storage_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'id-card-assets' and (select public.has_perm('id_studio')));

create policy "id_cards_storage_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'id-card-assets' and (select public.has_perm('id_studio')));

create policy "id_cards_storage_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'id-card-assets' and (select public.has_perm('id_studio')))
  with check (bucket_id = 'id-card-assets' and (select public.has_perm('id_studio')));

create policy "id_cards_storage_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'id-card-assets' and (select public.has_perm('id_studio')));

commit;

notify pgrst, 'reload schema';
