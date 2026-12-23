-- ============================================================================
-- Migration: Student & Visitor UX Features
--   1. events.prerequisites column + refresh public_event_list view
--   2. event_waitlist + join_event_waitlist() RPC (NO PII leak)
--   3. community_submissions (Pending Review queue for student Projects/Blogs)
--   4. resource_link_reports (Report broken / outdated resource links)
--   5. topic_suggestions + vote_topic_suggestion() atomic upvote RPC
--
-- Security notes:
--   - Uses public.has_perm(...) everywhere (safe for BOTH Auth0 JWTs and
--     Supabase UUIDs; never calls raw auth.uid()).
--   - Anonymous users can NEVER read emails/names from event_waitlist,
--     community_submissions, or resource_link_reports.
--   - Idempotent: safe to re-run in Supabase SQL Editor.
-- ============================================================================

begin;

-- ----------------------------------------------------------------------------
-- 1. Optional Prerequisites / "What to bring" column on public.events
-- ----------------------------------------------------------------------------
alter table public.events
  add column if not exists prerequisites text;

create or replace view public.public_event_list with (security_invoker = true) as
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
    featured, pinned_next_session, status, created_at, updated_at,
    prerequisites
  from public.events
  where status = 'published';

grant select on public.public_event_list to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Event Waitlist (when capacity is full)
-- ----------------------------------------------------------------------------
create table if not exists public.event_waitlist (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  attendee_name text not null check (char_length(btrim(attendee_name)) between 2 and 120),
  attendee_email text not null check (char_length(btrim(attendee_email)) between 5 and 160),
  roll_no text check (roll_no is null or char_length(btrim(roll_no)) <= 40),
  status text not null default 'waiting' check (status in ('waiting', 'invited', 'converted', 'removed')),
  created_at timestamptz not null default now()
);

create unique index if not exists event_waitlist_event_email_uniq
  on public.event_waitlist (event_id, lower(btrim(attendee_email)))
  where status <> 'removed';

create index if not exists event_waitlist_event_created_idx
  on public.event_waitlist (event_id, created_at asc);

alter table public.event_waitlist enable row level security;

revoke all on table public.event_waitlist from anon;
grant select, insert, update, delete on table public.event_waitlist to authenticated;

drop policy if exists event_waitlist_admin_select on public.event_waitlist;
drop policy if exists event_waitlist_admin_update on public.event_waitlist;
drop policy if exists event_waitlist_admin_delete on public.event_waitlist;

create policy event_waitlist_admin_select on public.event_waitlist
  for select to authenticated
  using (public.has_perm('registrations') or public.has_perm('events'));

create policy event_waitlist_admin_update on public.event_waitlist
  for update to authenticated
  using (public.has_perm('registrations') or public.has_perm('events'))
  with check (public.has_perm('registrations') or public.has_perm('events'));

create policy event_waitlist_admin_delete on public.event_waitlist
  for delete to authenticated
  using (public.has_perm('registrations') or public.has_perm('events'));

create or replace function public.join_event_waitlist(
  p_event_id uuid,
  p_name text,
  p_email text,
  p_roll_no text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.events%rowtype;
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_roll text := nullif(upper(regexp_replace(coalesce(p_roll_no, ''), '\s+', '', 'g')), '');
  v_waiting integer := 0;
begin
  if p_event_id is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_EVENT', 'message', 'Please select a valid event.');
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_NAME', 'message', 'Enter your full name (2 to 120 characters).');
  end if;
  if v_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' or char_length(v_email) > 160 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_EMAIL', 'message', 'Enter a valid email address.');
  end if;
  if v_roll is not null and char_length(v_roll) > 40 then
    return jsonb_build_object('ok', false, 'code', 'INVALID_ROLL', 'message', 'Roll number must be 40 characters or fewer.');
  end if;

  select * into v_event from public.events where id = p_event_id and status = 'published';
  if not found then
    return jsonb_build_object('ok', false, 'code', 'EVENT_NOT_FOUND', 'message', 'This event is not accepting waitlist requests.');
  end if;

  if v_event.end_at is not null and v_event.end_at < now() then
    return jsonb_build_object('ok', false, 'code', 'EVENT_ENDED', 'message', 'This session has already ended.');
  end if;

  -- Generic response on duplicate: never return existing student details
  if exists (
    select 1 from public.event_waitlist
    where event_id = p_event_id
      and lower(btrim(attendee_email)) = v_email
      and status <> 'removed'
  ) then
    return jsonb_build_object(
      'ok', true,
      'code', 'ALREADY_WAITLISTED',
      'message', 'You are already on the waitlist for this session. We will reach out if a seat opens up.'
    );
  end if;

  begin
    insert into public.event_waitlist (event_id, attendee_name, attendee_email, roll_no, status)
    values (p_event_id, v_name, v_email, v_roll, 'waiting');
  exception when unique_violation then
    return jsonb_build_object(
      'ok', true,
      'code', 'ALREADY_WAITLISTED',
      'message', 'You are already on the waitlist for this session. We will reach out if a seat opens up.'
    );
  end;

  select count(*)::integer into v_waiting
  from public.event_waitlist
  where event_id = p_event_id and status = 'waiting';

  return jsonb_build_object(
    'ok', true,
    'code', 'WAITLIST_JOINED',
    'position', v_waiting,
    'message', 'Added to the waitlist! We will notify you if a seat opens up.'
  );
end;
$$;

revoke all on function public.join_event_waitlist(uuid, text, text, text) from public;
grant execute on function public.join_event_waitlist(uuid, text, text, text) to anon, authenticated;

create or replace function public.get_event_waitlist_counts()
returns table (event_id uuid, waiting_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  select w.event_id, count(*)::integer as waiting_count
  from public.event_waitlist w
  join public.events e on e.id = w.event_id and e.status = 'published'
  where w.status = 'waiting'
  group by w.event_id;
$$;

revoke all on function public.get_event_waitlist_counts() from public;
grant execute on function public.get_event_waitlist_counts() to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Community Submissions Queue (Student Projects & Blog Pitches)
-- ----------------------------------------------------------------------------
create table if not exists public.community_submissions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('project', 'blog')),
  title text not null check (char_length(btrim(title)) between 3 and 140),
  url text check (url is null or char_length(url) <= 500),
  repo_url text check (repo_url is null or char_length(repo_url) <= 500),
  description text not null check (char_length(btrim(description)) between 10 and 2000),
  author_name text not null check (char_length(btrim(author_name)) between 2 and 120),
  author_email text not null check (char_length(btrim(author_email)) between 5 and 160),
  tags text[] not null default '{}'::text[],
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reviewer_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists community_submissions_status_idx
  on public.community_submissions (status, created_at desc);

alter table public.community_submissions enable row level security;

revoke all on table public.community_submissions from anon;
grant insert on table public.community_submissions to anon;
grant select, insert, update, delete on table public.community_submissions to authenticated;

drop policy if exists community_submissions_anon_insert on public.community_submissions;
drop policy if exists community_submissions_admin_select on public.community_submissions;
drop policy if exists community_submissions_admin_update on public.community_submissions;
drop policy if exists community_submissions_admin_delete on public.community_submissions;

create policy community_submissions_anon_insert on public.community_submissions
  for insert to anon, authenticated
  with check (status = 'pending' and reviewer_note is null and reviewed_at is null);

create policy community_submissions_admin_select on public.community_submissions
  for select to authenticated
  using (public.has_perm('projects') or public.has_perm('blog'));

create policy community_submissions_admin_update on public.community_submissions
  for update to authenticated
  using (public.has_perm('projects') or public.has_perm('blog'))
  with check (public.has_perm('projects') or public.has_perm('blog'));

create policy community_submissions_admin_delete on public.community_submissions
  for delete to authenticated
  using (public.has_perm('projects') or public.has_perm('blog'));

-- ----------------------------------------------------------------------------
-- 4. Resource Link Reports (Broken / Outdated link reports)
-- ----------------------------------------------------------------------------
create table if not exists public.resource_link_reports (
  id uuid primary key default gen_random_uuid(),
  resource_id text,
  resource_title text not null check (char_length(btrim(resource_title)) between 2 and 180),
  resource_url text check (resource_url is null or char_length(resource_url) <= 500),
  reason text not null check (reason in ('broken_link', 'outdated', 'paywalled', 'other')),
  note text check (note is null or char_length(note) <= 800),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists resource_link_reports_status_idx
  on public.resource_link_reports (status, created_at desc);

alter table public.resource_link_reports enable row level security;

revoke all on table public.resource_link_reports from anon;
grant insert on table public.resource_link_reports to anon;
grant select, insert, update, delete on table public.resource_link_reports to authenticated;

drop policy if exists resource_link_reports_anon_insert on public.resource_link_reports;
drop policy if exists resource_link_reports_admin_select on public.resource_link_reports;
drop policy if exists resource_link_reports_admin_update on public.resource_link_reports;
drop policy if exists resource_link_reports_admin_delete on public.resource_link_reports;

create policy resource_link_reports_anon_insert on public.resource_link_reports
  for insert to anon, authenticated
  with check (status = 'open');

create policy resource_link_reports_admin_select on public.resource_link_reports
  for select to authenticated
  using (public.has_perm('resources'));

create policy resource_link_reports_admin_update on public.resource_link_reports
  for update to authenticated
  using (public.has_perm('resources'))
  with check (public.has_perm('resources'));

create policy resource_link_reports_admin_delete on public.resource_link_reports
  for delete to authenticated
  using (public.has_perm('resources'));

-- ----------------------------------------------------------------------------
-- 5. Anonymous Topic Suggestions & Voting
-- ----------------------------------------------------------------------------
create table if not exists public.topic_suggestions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 4 and 120),
  track text not null default 'General' check (char_length(btrim(track)) between 2 and 40),
  details text check (details is null or char_length(details) <= 500),
  votes integer not null default 1 check (votes >= 0),
  status text not null default 'open' check (status in ('open', 'planned', 'done', 'hidden')),
  created_at timestamptz not null default now()
);

create index if not exists topic_suggestions_public_idx
  on public.topic_suggestions (status, votes desc, created_at desc);

alter table public.topic_suggestions enable row level security;

revoke all on table public.topic_suggestions from anon;
grant select, insert on table public.topic_suggestions to anon;
grant select, insert, update, delete on table public.topic_suggestions to authenticated;

drop policy if exists topic_suggestions_public_select on public.topic_suggestions;
drop policy if exists topic_suggestions_anon_insert on public.topic_suggestions;
drop policy if exists topic_suggestions_admin_select on public.topic_suggestions;
drop policy if exists topic_suggestions_admin_update on public.topic_suggestions;
drop policy if exists topic_suggestions_admin_delete on public.topic_suggestions;

create policy topic_suggestions_public_select on public.topic_suggestions
  for select to anon, authenticated
  using (status in ('open', 'planned', 'done'));

create policy topic_suggestions_anon_insert on public.topic_suggestions
  for insert to anon, authenticated
  with check (status = 'open' and votes = 1);

create policy topic_suggestions_admin_select on public.topic_suggestions
  for select to authenticated
  using (public.has_perm('events'));

create policy topic_suggestions_admin_update on public.topic_suggestions
  for update to authenticated
  using (public.has_perm('events'))
  with check (public.has_perm('events'));

create policy topic_suggestions_admin_delete on public.topic_suggestions
  for delete to authenticated
  using (public.has_perm('events'));

create or replace function public.vote_topic_suggestion(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_votes integer;
begin
  if p_id is null then
    return jsonb_build_object('ok', false, 'message', 'Invalid topic.');
  end if;

  update public.topic_suggestions
  set votes = votes + 1
  where id = p_id
    and status in ('open', 'planned')
  returning votes into v_votes;

  if v_votes is null then
    return jsonb_build_object('ok', false, 'message', 'Topic not found or voting closed.');
  end if;

  return jsonb_build_object('ok', true, 'votes', v_votes);
end;
$$;

revoke all on function public.vote_topic_suggestion(uuid) from public;
grant execute on function public.vote_topic_suggestion(uuid) to anon, authenticated;

commit;
