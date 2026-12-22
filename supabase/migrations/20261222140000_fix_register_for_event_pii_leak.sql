-- SECURITY FIX: Prevent anonymous PII & ticket code leak in register_for_event.
-- Previously, submitting an already-registered email returned that attendee's
-- full name, roll number, email, registration ID, status, join link, and
-- ticket_code (boarding pass), allowing anyone who knew a student's email to
-- steal their pass and check in as them.
--
-- Fix: Fail closed with a generic ALREADY_REGISTERED response containing ZERO
-- attendee PII, ticket codes, or join links. Also handle concurrent races via
-- exception when unique_violation.
--
-- Run in Supabase Dashboard -> SQL Editor -> New Query -> Run.

begin;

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

  -- Duplicate email check: NEVER return attendee name, roll number, ticket code, or join link
  if exists (
    select 1
    from public.event_registrations
    where event_id = p_event_id
      and lower(btrim(attendee_email)) = v_email
      and status <> 'cancelled'
  ) then
    return jsonb_build_object(
      'ok', false,
      'code', 'ALREADY_REGISTERED',
      'message', 'This email is already registered for this event. Open this page on the device you registered with to view your saved QR pass, or check in at the event desk with your student ID.'
    );
  end if;

  -- Duplicate roll number check (generic failure, no PII leaked)
  if v_roll is not null and exists (
    select 1
    from public.event_registrations
    where event_id = p_event_id
      and roll_no is not null
      and upper(regexp_replace(roll_no, '\s+', '', 'g')) = v_roll
      and status <> 'cancelled'
  ) then
    return jsonb_build_object(
      'ok', false,
      'code', 'ROLL_EXISTS',
      'message', 'This roll number is already registered for this event. If you need help recovering your pass, please contact the organizers at the check-in desk.'
    );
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
exception
  when unique_violation then
    return jsonb_build_object(
      'ok', false,
      'code', 'ALREADY_REGISTERED',
      'message', 'This email or roll number is already registered for this event. Open this page on the device you registered with to view your saved QR pass, or check in at the event desk with your student ID.'
    );
end;
$$;

revoke all on function public.register_for_event(uuid, text, text, text, jsonb) from public;
grant execute on function public.register_for_event(uuid, text, text, text, jsonb) to anon, authenticated;

commit;

notify pgrst, 'reload schema';
