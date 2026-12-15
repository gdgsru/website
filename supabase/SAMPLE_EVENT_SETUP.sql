-- ============================================================================
-- Migration: Built-in Event Registration Page, Custom Questions & Door Check-in
-- Run in: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Idempotent & security-advisor compliant (RLS + SECURITY DEFINER RPCs).
-- ============================================================================

begin;

-- 1. Extend public.events with registration toggles, capacity, and custom questions
alter table public.events
  add column if not exists registration_enabled boolean not null default true,
  add column if not exists max_capacity integer,
  add column if not exists custom_questions jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'events_max_capacity_pos'
  ) then
    alter table public.events
      add constraint events_max_capacity_pos check (max_capacity is null or max_capacity > 0);
  end if;
end $$;

-- 2. Refresh public_event_list view to include registration fields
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
    featured, pinned_next_session, status, created_at, updated_at
  from public.events
  where status = 'published';

grant select on public.public_event_list to anon, authenticated;

-- 3. Create public.event_registrations table (private PII; locked via RLS)
create table if not exists public.event_registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  attendee_name text not null check (char_length(btrim(attendee_name)) between 2 and 120),
  attendee_email text not null check (char_length(btrim(attendee_email)) between 5 and 160),
  roll_no text,
  custom_answers jsonb not null default '{}'::jsonb,
  ticket_code text not null unique check (ticket_code ~ '^GDGREG-[A-HJ-NP-Z2-9]{8}$'),
  status text not null default 'confirmed' check (status in ('confirmed', 'waitlisted', 'cancelled')),
  checked_in boolean not null default false,
  checked_in_at timestamptz,
  registered_at timestamptz not null default now()
);

create index if not exists event_registrations_event_idx
  on public.event_registrations (event_id, registered_at desc);

create unique index if not exists event_registrations_event_email_uq
  on public.event_registrations (event_id, lower(btrim(attendee_email)))
  where status <> 'cancelled';

create unique index if not exists event_registrations_event_roll_uq
  on public.event_registrations (event_id, upper(regexp_replace(roll_no, '\s+', '', 'g')))
  where roll_no is not null and btrim(roll_no) <> '' and status <> 'cancelled';

alter table public.event_registrations enable row level security;

revoke all on table public.event_registrations from anon;
grant select, insert, update, delete on table public.event_registrations to authenticated;

drop policy if exists event_registrations_admin_select on public.event_registrations;
drop policy if exists event_registrations_admin_insert on public.event_registrations;
drop policy if exists event_registrations_admin_update on public.event_registrations;
drop policy if exists event_registrations_admin_delete on public.event_registrations;

create policy event_registrations_admin_select on public.event_registrations
  for select to authenticated
  using (public.is_admin());

create policy event_registrations_admin_insert on public.event_registrations
  for insert to authenticated
  with check (public.is_admin());

create policy event_registrations_admin_update on public.event_registrations
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy event_registrations_admin_delete on public.event_registrations
  for delete to authenticated
  using (public.is_admin());

-- 4. Public aggregate seat count RPC (zero PII)
create or replace function public.get_event_registration_counts()
returns table (
  event_id uuid,
  confirmed_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.event_id, count(*)::integer as confirmed_count
  from public.event_registrations r
  join public.events e on e.id = r.event_id
  where e.status = 'published'
    and r.status = 'confirmed'
  group by r.event_id;
$$;

revoke all on function public.get_event_registration_counts() from public;
grant execute on function public.get_event_registration_counts() to anon, authenticated;

-- 5. Public Registration RPC (atomic capacity & duplicate protection)
create or replace function public.register_for_event(
  p_event_id uuid,
  p_name text,
  p_email text,
  p_roll_no text default null,
  p_answers jsonb default '{}'::jsonb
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
  v_answers jsonb := case when jsonb_typeof(p_answers) = 'object' then p_answers else '{}'::jsonb end;
  v_existing public.event_registrations%rowtype;
  v_count integer := 0;
  v_q jsonb;
  v_qid text;
  v_ans text;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_i integer;
  v_inserted public.event_registrations%rowtype;
begin
  if p_event_id is null then
    return jsonb_build_object('ok', false, 'code', 'INVALID_EVENT', 'message', 'Please select an event.');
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

  -- Lock the event row to keep capacity & duplicate checks concurrency-safe
  select * into v_event
  from public.events
  where id = p_event_id
  for update;

  if not found or v_event.status <> 'published' then
    return jsonb_build_object('ok', false, 'code', 'EVENT_NOT_FOUND', 'message', 'This event is not currently accepting registrations.');
  end if;

  if not coalesce(v_event.registration_enabled, true) then
    return jsonb_build_object('ok', false, 'code', 'REGISTRATION_DISABLED', 'message', 'On-site registration is disabled for this event.');
  end if;

  if v_event.end_at is not null and v_event.end_at < now() then
    return jsonb_build_object('ok', false, 'code', 'EVENT_ENDED', 'message', 'Registration is closed because this event has already ended.');
  end if;

  -- Existing active registration with same email -> return confirmation pass cleanly
  select * into v_existing
  from public.event_registrations
  where event_id = p_event_id
    and lower(btrim(attendee_email)) = v_email
    and status <> 'cancelled'
  limit 1;

  if found then
    return jsonb_build_object(
      'ok', true,
      'already_registered', true,
      'id', v_existing.id,
      'ticket_code', v_existing.ticket_code,
      'status', v_existing.status,
      'attendee_name', v_existing.attendee_name,
      'attendee_email', v_existing.attendee_email,
      'roll_no', v_existing.roll_no,
      'registered_at', v_existing.registered_at,
      'event', jsonb_build_object(
        'id', v_event.id,
        'title', v_event.title,
        'slug', v_event.slug,
        'start_at', v_event.start_at,
        'end_at', v_event.end_at,
        'timezone', v_event.timezone,
        'venue', v_event.venue,
        'event_mode', v_event.event_mode,
        'join_link', coalesce(v_event.join_link, v_event.online_url)
      )
    );
  end if;

  -- Duplicate roll number check
  if v_roll is not null then
    select * into v_existing
    from public.event_registrations
    where event_id = p_event_id
      and roll_no is not null
      and upper(regexp_replace(roll_no, '\s+', '', 'g')) = v_roll
      and status <> 'cancelled'
    limit 1;

    if found then
      return jsonb_build_object(
        'ok', false,
        'code', 'ROLL_EXISTS',
        'message', 'This roll number is already registered for this event with another email address.'
      );
    end if;
  end if;

  -- Validate required custom questions configured for this event
  if jsonb_typeof(v_event.custom_questions) = 'array' then
    for v_q in select * from jsonb_array_elements(v_event.custom_questions) loop
      if coalesce((v_q->>'required')::boolean, false) then
        v_qid := coalesce(v_q->>'id', v_q->>'label', '');
        v_ans := btrim(coalesce(v_answers->>v_qid, ''));
        if v_ans = '' or v_ans = 'false' then
          return jsonb_build_object(
            'ok', false,
            'code', 'MISSING_QUESTION',
            'message', format('Please complete the required field: %s', coalesce(v_q->>'label', 'Question'))
          );
        end if;
      end if;
    end loop;
  end if;

  -- Check capacity
  select count(*)::integer into v_count
  from public.event_registrations
  where event_id = p_event_id and status = 'confirmed';

  if v_event.max_capacity is not null and v_count >= v_event.max_capacity then
    return jsonb_build_object(
      'ok', false,
      'code', 'CAPACITY_FULL',
      'message', 'All seats for this event have been filled.'
    );
  end if;

  -- Generate unambiguous 8-char pass code: GDGREG-XXXXXXXX
  loop
    v_bytes := decode(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 'hex');
    v_code := 'GDGREG-';
    for v_i in 0..7 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, v_i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.event_registrations where ticket_code = v_code);
  end loop;

  insert into public.event_registrations (
    event_id, attendee_name, attendee_email, roll_no, custom_answers, ticket_code, status
  ) values (
    p_event_id, v_name, v_email, v_roll, v_answers, v_code, 'confirmed'
  )
  returning * into v_inserted;

  return jsonb_build_object(
    'ok', true,
    'already_registered', false,
    'id', v_inserted.id,
    'ticket_code', v_inserted.ticket_code,
    'status', v_inserted.status,
    'attendee_name', v_inserted.attendee_name,
    'attendee_email', v_inserted.attendee_email,
    'roll_no', v_inserted.roll_no,
    'custom_answers', v_inserted.custom_answers,
    'registered_at', v_inserted.registered_at,
    'remaining_seats', case when v_event.max_capacity is not null then greatest(0, v_event.max_capacity - (v_count + 1)) else null end,
    'event', jsonb_build_object(
      'id', v_event.id,
      'title', v_event.title,
      'slug', v_event.slug,
      'start_at', v_event.start_at,
      'end_at', v_event.end_at,
      'timezone', v_event.timezone,
      'venue', v_event.venue,
      'event_mode', v_event.event_mode,
      'join_link', coalesce(v_event.join_link, v_event.online_url)
    )
  );
end;
$$;

revoke all on function public.register_for_event(uuid, text, text, text, jsonb) from public;
grant execute on function public.register_for_event(uuid, text, text, text, jsonb) to anon, authenticated;

-- 6. Admin RPC: Check in a registrant (by ticket code or id) and mark attended
create or replace function public.admin_check_in_registration(
  p_event_id uuid,
  p_ticket_or_reg_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg public.event_registrations%rowtype;
  v_token text := btrim(coalesce(p_ticket_or_reg_id, ''));
  v_already boolean := false;
  v_att_id uuid;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  select * into v_reg
  from public.event_registrations
  where event_id = p_event_id
    and status <> 'cancelled'
    and (
      ticket_code = upper(v_token)
      or id::text = v_token
    )
  limit 1;

  if not found then
    return jsonb_build_object('ok', false, 'message', 'No active registration found for this pass code.');
  end if;

  v_already := v_reg.checked_in;

  update public.event_registrations
  set checked_in = true,
      checked_in_at = coalesce(checked_in_at, now())
  where id = v_reg.id;

  -- Upsert into attendance_records so certificate claims unlock seamlessly
  if v_reg.roll_no is not null then
    select id into v_att_id from public.attendance_records
    where event_id = p_event_id and upper(regexp_replace(coalesce(roll_no, ''), '\s+', '', 'g')) = upper(regexp_replace(v_reg.roll_no, '\s+', '', 'g'))
    limit 1;
  end if;

  if v_att_id is null then
    select id into v_att_id from public.attendance_records
    where event_id = p_event_id and lower(btrim(coalesce(attendee_email, ''))) = lower(btrim(v_reg.attendee_email))
    limit 1;
  end if;

  if v_att_id is not null then
    update public.attendance_records
    set attendee_name = v_reg.attendee_name,
        roll_no = coalesce(v_reg.roll_no, roll_no),
        attendee_email = coalesce(lower(btrim(v_reg.attendee_email)), attendee_email),
        attendance_status = 'attended'
    where id = v_att_id;
  else
    insert into public.attendance_records (
      event_id, attendee_name, roll_no, attendee_email, attendance_status
    ) values (
      p_event_id, v_reg.attendee_name, v_reg.roll_no, lower(btrim(v_reg.attendee_email)), 'attended'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'already_checked_in', v_already,
    'registration_id', v_reg.id,
    'ticket_code', v_reg.ticket_code,
    'attendee_name', v_reg.attendee_name,
    'roll_no', v_reg.roll_no,
    'attendee_email', v_reg.attendee_email
  );
end;
$$;

revoke all on function public.admin_check_in_registration(uuid, text) from public;
grant execute on function public.admin_check_in_registration(uuid, text) to authenticated;

-- 7. Admin RPC: Sync registrants to attendance_records in bulk
create or replace function public.sync_registrations_to_attendance(
  p_event_id uuid,
  p_only_checked_in boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reg public.event_registrations%rowtype;
  v_att_id uuid;
  v_synced integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Admin access required';
  end if;

  for v_reg in
    select * from public.event_registrations
    where event_id = p_event_id
      and status = 'confirmed'
      and (not coalesce(p_only_checked_in, false) or checked_in = true)
  loop
    v_att_id := null;

    if v_reg.roll_no is not null then
      select id into v_att_id from public.attendance_records
      where event_id = p_event_id and upper(regexp_replace(coalesce(roll_no, ''), '\s+', '', 'g')) = upper(regexp_replace(v_reg.roll_no, '\s+', '', 'g'))
      limit 1;
    end if;

    if v_att_id is null then
      select id into v_att_id from public.attendance_records
      where event_id = p_event_id and lower(btrim(coalesce(attendee_email, ''))) = lower(btrim(v_reg.attendee_email))
      limit 1;
    end if;

    if v_att_id is not null then
      update public.attendance_records
      set attendee_name = v_reg.attendee_name,
          roll_no = coalesce(v_reg.roll_no, roll_no),
          attendee_email = coalesce(lower(btrim(v_reg.attendee_email)), attendee_email),
          attendance_status = 'attended'
      where id = v_att_id;
    else
      insert into public.attendance_records (
        event_id, attendee_name, roll_no, attendee_email, attendance_status
      ) values (
        p_event_id, v_reg.attendee_name, v_reg.roll_no, lower(btrim(v_reg.attendee_email)), 'attended'
      );
    end if;

    v_synced := v_synced + 1;
  end loop;

  return jsonb_build_object('ok', true, 'synced', v_synced);
end;
$$;

revoke all on function public.sync_registrations_to_attendance(uuid, boolean) from public;
grant execute on function public.sync_registrations_to_attendance(uuid, boolean) to authenticated;


-- ============================================================================
-- Sample Upcoming Event with Registration & Custom Questions
-- ============================================================================
insert into public.events (
  title,
  slug,
  category,
  summary,
  description,
  start_at,
  end_at,
  timezone,
  event_tier,
  event_mode,
  venue,
  speakers,
  speaker,
  registration_enabled,
  max_capacity,
  custom_questions,
  calendar_enabled,
  status
) values (
  'Sample Workshop: Building with Gemini & Cloud Run',
  'sample-gemini-cloud-run-2026',
  'AI/ML',
  'Hands-on session building serverless AI apps with Gemini API and deploying to Cloud Run.',
  E'Join GDG on Campus SR University for an interactive hands-on workshop.\n\nWhat you will build:\n- Structured prompts & tool calling with Gemini\n- Deploying a live serverless endpoint on Google Cloud Run\n- Live Q&A and instant digital certificate claim after attendance check-in',
  date_trunc('hour', now() + interval '7 days'),
  date_trunc('hour', now() + interval '7 days' + interval '2 hours'),
  'Asia/Kolkata',
  'standard',
  'in_person',
  'Block C · Seminar Hall 2',
  'GDG SRU Tech Team',
  'GDG SRU Tech Team',
  true,
  120,
  '[
    {"id": "q_branch", "label": "Branch & Year", "type": "select", "required": true, "options": ["CSE 2nd Year", "CSE 3rd Year", "AI & DS", "ECE", "Other"]},
    {"id": "q_github", "label": "GitHub Profile URL (optional)", "type": "text", "required": false, "placeholder": "https://github.com/username"},
    {"id": "q_laptop", "label": "I will bring my own laptop for hands-on labs", "type": "checkbox", "required": true}
  ]'::jsonb,
  true,
  'published'
)
on conflict (slug) do update set
  title = excluded.title,
  category = excluded.category,
  summary = excluded.summary,
  description = excluded.description,
  start_at = excluded.start_at,
  end_at = excluded.end_at,
  venue = excluded.venue,
  speakers = excluded.speakers,
  speaker = excluded.speaker,
  registration_enabled = excluded.registration_enabled,
  max_capacity = excluded.max_capacity,
  custom_questions = excluded.custom_questions,
  status = 'published';

-- To remove this sample event later:
-- delete from public.events where slug = 'sample-gemini-cloud-run-2026';

commit;

notify pgrst, 'reload schema';
