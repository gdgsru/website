-- ==============================================================================
-- GDG on Campus · SR University — Live Supabase Schema Reference Snapshot
-- Generated directly from live Postgres (isfhqbytrbilceqddnll) on 2026-12-29.
--
-- PURPOSE: Ground-truth read-only reference for engineers changing the database.
-- DO NOT execute this file directly on a live database. See supabase/MIGRATIONS.md
-- for migration history, drift reconciliation, and safe change procedures.
-- ==============================================================================

-- Inventory: 50 relations in public/private (columns) · 94 RLS/storage policies

-- ==============================================================================
-- 1. Tables & Views (Columns, Types, Nullability, Defaults)
-- ==============================================================================

-- private.certificate_claim_rate_limits (3 columns)
--   ip_hash text NOT NULL
--   window_start timestamp with time zone NOT NULL
--   attempt_count integer NOT NULL DEFAULT 0

-- private.certificate_secret (2 columns)
--   id boolean NOT NULL DEFAULT true
--   salt text NOT NULL DEFAULT (replace((gen_random_uuid())::text, '-'::text, ''::text) || replace((gen_random_uuid())::text, '-'::text, ''::text))

-- public.admin_users (3 columns)
--   user_id uuid NOT NULL
--   email text NOT NULL
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.admin_whitelist_emails (8 columns)
--   email text NOT NULL
--   note text
--   added_at timestamp with time zone NOT NULL DEFAULT now()
--   added_by text
--   display_name text
--   is_owner boolean NOT NULL DEFAULT false
--   permissions jsonb NOT NULL DEFAULT '{}'::jsonb
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.attendance_records (12 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   event_id uuid NOT NULL
--   attendee_name text
--   attendee_email text
--   attendance_status text NOT NULL DEFAULT 'attended'::text
--   imported_at timestamp with time zone NOT NULL DEFAULT now()
--   created_by uuid
--   roll_no text
--   name_norm text
--   roll_norm text
--   email_norm text
--   purge_at timestamp with time zone

-- public.audit_logs (6 columns)
--   id bigint NOT NULL
--   actor_id uuid
--   action text NOT NULL
--   table_name text NOT NULL
--   record_id text
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.blog_entries (17 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   title text NOT NULL
--   author text NOT NULL DEFAULT ''::text
--   description text NOT NULL DEFAULT ''::text
--   image_url text
--   category text NOT NULL DEFAULT 'General'::text
--   external_url text
--   status text NOT NULL DEFAULT 'draft'::text
--   featured boolean NOT NULL DEFAULT false
--   sort_order integer NOT NULL DEFAULT 0
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   series_id uuid
--   slug text
--   body_md text
--   reading_time_min integer
--   published_at timestamp with time zone

-- public.blog_series (9 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   title text NOT NULL
--   slug text NOT NULL
--   description text NOT NULL DEFAULT ''::text
--   color text NOT NULL DEFAULT 'b'::text
--   status text NOT NULL DEFAULT 'published'::text
--   sort_order integer NOT NULL DEFAULT 0
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.cert_audit_log (6 columns)
--   id bigint NOT NULL
--   actor uuid
--   action text NOT NULL
--   table_name text NOT NULL
--   event_id uuid
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.certificate_configs (5 columns)
--   event_id uuid NOT NULL
--   enabled boolean NOT NULL DEFAULT false
--   template_id uuid
--   fields jsonb NOT NULL DEFAULT '{}'::jsonb
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.certificate_global_settings (4 columns)
--   id smallint NOT NULL DEFAULT 1
--   default_layout jsonb NOT NULL DEFAULT '{}'::jsonb
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_by uuid

-- public.certificate_templates (6 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   name text NOT NULL
--   html_template text NOT NULL
--   is_active boolean NOT NULL DEFAULT false
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.claim_attempts (3 columns)
--   id bigint NOT NULL
--   ip_hash text NOT NULL
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.community_points (11 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   period_id uuid NOT NULL
--   student_name text NOT NULL
--   email_hash text NOT NULL
--   activity_type text NOT NULL
--   source_ref text NOT NULL
--   points integer NOT NULL
--   note text NOT NULL DEFAULT ''::text
--   recorded_by uuid
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   verified boolean NOT NULL DEFAULT true

-- public.community_submissions (13 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   kind text NOT NULL
--   title text NOT NULL
--   url text
--   repo_url text
--   description text NOT NULL
--   author_name text NOT NULL
--   author_email text NOT NULL
--   tags ARRAY NOT NULL DEFAULT '{}'::text[]
--   status text NOT NULL DEFAULT 'pending'::text
--   reviewer_note text
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   reviewed_at timestamp with time zone

-- public.credential_receipts (8 columns)
--   credential_id text NOT NULL
--   event_id uuid NOT NULL
--   identity_hash text NOT NULL
--   recipient_name text NOT NULL
--   status text NOT NULL DEFAULT 'verified'::text
--   issued_at timestamp with time zone NOT NULL DEFAULT now()
--   revoked_at timestamp with time zone
--   purge_at timestamp with time zone NOT NULL

-- public.easter_egg_participants (9 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   roll_number text NOT NULL
--   full_name text NOT NULL
--   hunt_points integer NOT NULL DEFAULT 0
--   wheel_entrant boolean NOT NULL DEFAULT false
--   wheel_number integer
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   has_won boolean NOT NULL DEFAULT false

-- public.easter_egg_prizes (7 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   position integer NOT NULL DEFAULT 0
--   title text NOT NULL
--   status text NOT NULL DEFAULT 'available'::text
--   won_by_number integer
--   won_at timestamp with time zone
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.easter_egg_settings (6 columns)
--   id smallint NOT NULL DEFAULT 1
--   rules_text text NOT NULL DEFAULT ''::text
--   countdown_title text NOT NULL DEFAULT 'Hunt ends in'::text
--   countdown_ends_at timestamp with time zone
--   countdown_enabled boolean NOT NULL DEFAULT false
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.easter_egg_wheel_state (7 columns)
--   id smallint NOT NULL DEFAULT 1
--   status text NOT NULL DEFAULT 'idle'::text
--   started_at timestamp with time zone
--   winner_number integer
--   winner_prize_id uuid
--   winner_prize_title text
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.event_certificates (17 columns)
--   event_id uuid NOT NULL
--   event_date date
--   host_chapter text NOT NULL DEFAULT ''::text
--   cert_tag text NOT NULL DEFAULT 'OFFICIAL CREDENTIAL'::text
--   cert_title text NOT NULL DEFAULT 'Certificate of Participation'::text
--   track text NOT NULL DEFAULT ''::text
--   skills ARRAY NOT NULL DEFAULT '{}'::text[]
--   dossier_tag text NOT NULL DEFAULT ''::text
--   curriculum_status text NOT NULL DEFAULT 'STATUS: COMPLETED'::text
--   curriculum_text text NOT NULL DEFAULT ''::text
--   curriculum_bullets boolean NOT NULL DEFAULT false
--   signatories jsonb NOT NULL DEFAULT '[]'::jsonb
--   layout jsonb NOT NULL DEFAULT '{}'::jsonb
--   claims_enabled boolean NOT NULL DEFAULT false
--   purge_at timestamp with time zone
--   details_updated_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_by uuid

-- public.event_partners (7 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   event_id uuid NOT NULL
--   role text NOT NULL
--   name text NOT NULL
--   logo_path text
--   sort_order integer NOT NULL DEFAULT 0
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.event_registrations (11 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   event_id uuid NOT NULL
--   attendee_name text NOT NULL
--   attendee_email text NOT NULL
--   roll_no text
--   custom_answers jsonb NOT NULL DEFAULT '{}'::jsonb
--   ticket_code text NOT NULL
--   status text NOT NULL DEFAULT 'confirmed'::text
--   checked_in boolean NOT NULL DEFAULT false
--   checked_in_at timestamp with time zone
--   registered_at timestamp with time zone NOT NULL DEFAULT now()

-- public.event_waitlist (7 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   event_id uuid NOT NULL
--   attendee_name text NOT NULL
--   attendee_email text NOT NULL
--   roll_no text
--   status text NOT NULL DEFAULT 'waiting'::text
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.events (44 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   title text NOT NULL
--   slug text NOT NULL
--   category text NOT NULL DEFAULT 'Other'::text
--   summary text NOT NULL DEFAULT ''::text
--   description text NOT NULL DEFAULT ''::text
--   image_url text
--   start_at timestamp with time zone
--   end_at timestamp with time zone
--   timezone text NOT NULL DEFAULT 'Asia/Kolkata'::text
--   venue text
--   online_url text
--   registration_url text
--   status text NOT NULL DEFAULT 'draft'::text
--   featured boolean NOT NULL DEFAULT false
--   pinned_next_session boolean NOT NULL DEFAULT false
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   speaker text
--   event_tier text NOT NULL DEFAULT 'standard'::text
--   event_mode text NOT NULL DEFAULT 'in_person'::text
--   join_link text
--   banner_url text
--   accent_color text NOT NULL DEFAULT 'blue'::text
--   speakers text
--   rsvp_url text
--   syllabus_url text
--   discord_channel_url text
--   resource_url text
--   calendar_enabled boolean NOT NULL DEFAULT true
--   certificates_ready boolean NOT NULL DEFAULT false
--   program_milestones jsonb NOT NULL DEFAULT '[]'::jsonb
--   rsvp_platform text
--   registration_enabled boolean NOT NULL DEFAULT true
--   max_capacity integer
--   custom_questions jsonb NOT NULL DEFAULT '[]'::jsonb
--   recap_summary text
--   attendee_count integer
--   slides_url text
--   recording_url text
--   repo_url text
--   gallery_urls jsonb NOT NULL DEFAULT '[]'::jsonb
--   takeaways jsonb NOT NULL DEFAULT '[]'::jsonb
--   prerequisites text

-- public.id_cards (26 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   full_name text NOT NULL DEFAULT ''::text
--   front_role text NOT NULL DEFAULT ''::text
--   department text NOT NULL DEFAULT ''::text
--   back_title text NOT NULL DEFAULT 'Core Team'::text
--   node text NOT NULL DEFAULT 'SR University'::text
--   term text NOT NULL DEFAULT '2026'::text
--   access_badge text NOT NULL DEFAULT 'MEMBER'::text
--   org_name text NOT NULL DEFAULT 'GDG on Campus'::text
--   org_subline text NOT NULL DEFAULT 'SR University'::text
--   mission_line text NOT NULL DEFAULT '#GDGOnCampus'::text
--   return_address text NOT NULL DEFAULT 'gdg@sru.edu.in · gdgsru.pages.dev'::text
--   theme text NOT NULL DEFAULT 'gdg-on-campus'::text
--   domains jsonb NOT NULL DEFAULT '["web", "android", "cloud", "aiml"]'::jsonb
--   github text NOT NULL DEFAULT ''::text
--   linkedin text NOT NULL DEFAULT ''::text
--   discord text NOT NULL DEFAULT ''::text
--   email text NOT NULL DEFAULT ''::text
--   profile_url text NOT NULL DEFAULT 'https://gdgsru.pages.dev'::text
--   avatar_path text
--   avatar_zoom integer NOT NULL DEFAULT 100
--   avatar_pos_x integer NOT NULL DEFAULT 50
--   avatar_pos_y integer NOT NULL DEFAULT 32
--   card_data jsonb NOT NULL DEFAULT '{}'::jsonb
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.leaderboard_periods (8 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   title text NOT NULL
--   period_type text NOT NULL
--   starts_on date NOT NULL
--   ends_on date NOT NULL
--   enabled boolean NOT NULL DEFAULT true
--   published boolean NOT NULL DEFAULT false
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.member_profiles (15 columns)
--   handle text NOT NULL
--   email_hash text NOT NULL
--   roll_norm text
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   hidden boolean NOT NULL DEFAULT false
--   name text
--   department text
--   cohort text
--   avatar text DEFAULT 'avatar-01'::text
--   theme text DEFAULT 'google-blue'::text
--   bio text
--   skills ARRAY DEFAULT '{}'::text[]
--   achievement_text text
--   achievement_icon text
--   social_links jsonb DEFAULT '{}'::jsonb

-- public.point_rules (7 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   activity_type text NOT NULL
--   label text NOT NULL
--   points integer NOT NULL
--   max_per_period integer NOT NULL DEFAULT 1
--   enabled boolean NOT NULL DEFAULT true
--   sort_order integer NOT NULL DEFAULT 0

-- public.projects (17 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   title text NOT NULL
--   slug text NOT NULL
--   summary text
--   description text
--   tech_stack jsonb NOT NULL DEFAULT '[]'::jsonb
--   team_names text
--   event_id uuid
--   repo_url text
--   demo_url text
--   cover_url text
--   accent_color text NOT NULL DEFAULT 'blue'::text
--   featured boolean NOT NULL DEFAULT false
--   sort_order integer NOT NULL DEFAULT 0
--   status text NOT NULL DEFAULT 'draft'::text
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.public_blog_list (15 columns)
--   id uuid
--   title text
--   author text
--   description text
--   image_url text
--   category text
--   external_url text
--   series_id uuid
--   featured boolean
--   sort_order integer
--   created_at timestamp with time zone
--   slug text
--   body_md text
--   reading_time_min integer
--   published_at timestamp with time zone

-- public.public_blog_series (7 columns)
--   id uuid
--   title text
--   slug text
--   description text
--   color text
--   sort_order integer
--   created_at timestamp with time zone

-- public.public_event_list (44 columns)
--   id uuid
--   title text
--   slug text
--   category text
--   summary text
--   description text
--   image_url text
--   banner_url text
--   start_at timestamp with time zone
--   end_at timestamp with time zone
--   timezone text
--   event_tier text
--   event_mode text
--   accent_color text
--   venue text
--   join_link text
--   online_url text
--   speakers text
--   speaker text
--   rsvp_url text
--   registration_url text
--   rsvp_platform text
--   syllabus_url text
--   discord_channel_url text
--   resource_url text
--   calendar_enabled boolean
--   certificates_ready boolean
--   program_milestones jsonb
--   registration_enabled boolean
--   max_capacity integer
--   custom_questions jsonb
--   recap_summary text
--   attendee_count integer
--   slides_url text
--   recording_url text
--   repo_url text
--   gallery_urls jsonb
--   takeaways jsonb
--   featured boolean
--   pinned_next_session boolean
--   status text
--   created_at timestamp with time zone
--   updated_at timestamp with time zone
--   prerequisites text

-- public.public_main_leaderboard (5 columns)
--   period_id uuid
--   period_title text
--   student_name text
--   points integer
--   rank bigint

-- public.public_main_leaderboard_cache (6 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   period_id uuid NOT NULL
--   period_title text NOT NULL
--   student_name text NOT NULL
--   points integer NOT NULL
--   refreshed_at timestamp with time zone NOT NULL DEFAULT now()

-- public.public_point_rules (4 columns)
--   activity_type text
--   label text
--   points integer
--   sort_order integer

-- public.public_projects (19 columns)
--   id uuid
--   title text
--   slug text
--   summary text
--   description text
--   tech_stack jsonb
--   team_names text
--   event_id uuid
--   event_title text
--   event_slug text
--   repo_url text
--   demo_url text
--   cover_url text
--   accent_color text
--   featured boolean
--   sort_order integer
--   status text
--   created_at timestamp with time zone
--   updated_at timestamp with time zone

-- public.public_resource_list (17 columns)
--   id uuid
--   kind text
--   title text
--   description text
--   category text
--   resource_type text
--   image_url text
--   destination_url text
--   access_type text
--   limitations text
--   eligibility text
--   featured boolean
--   sort_order integer
--   created_at timestamp with time zone
--   review_status text
--   last_verified_at timestamp with time zone
--   updated_at timestamp with time zone

-- public.public_site_settings (3 columns)
--   key text
--   value jsonb
--   updated_at timestamp with time zone

-- public.public_sponsored_leaderboards (9 columns)
--   leaderboard_id uuid
--   title text
--   program_name text
--   period_label text
--   student_name text
--   points integer
--   rank bigint
--   leaderboard_sort_order integer
--   entry_sort_order integer

-- public.public_team_departments (7 columns)
--   name text
--   slug text
--   heading text
--   description text
--   blurb text
--   kind text
--   sort_order integer

-- public.public_team_list (14 columns)
--   id uuid
--   name text
--   role text
--   department text
--   leadership_order integer
--   bio text
--   photo_url text
--   social_links jsonb
--   sort_order integer
--   member_code text
--   card_subtitle text
--   level text
--   accent text
--   photo_position text

-- public.resource_link_reports (8 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   resource_id text
--   resource_title text NOT NULL
--   resource_url text
--   reason text NOT NULL
--   note text
--   status text NOT NULL DEFAULT 'open'::text
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- public.resources (19 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   kind text NOT NULL
--   title text NOT NULL
--   description text NOT NULL DEFAULT ''::text
--   category text NOT NULL DEFAULT 'General'::text
--   resource_type text NOT NULL DEFAULT 'link'::text
--   image_url text
--   destination_url text
--   access_type text NOT NULL DEFAULT 'free'::text
--   limitations text NOT NULL DEFAULT ''::text
--   eligibility text NOT NULL DEFAULT ''::text
--   event_id uuid
--   status text NOT NULL DEFAULT 'draft'::text
--   featured boolean NOT NULL DEFAULT false
--   sort_order integer NOT NULL DEFAULT 0
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   last_verified_at timestamp with time zone
--   review_status text NOT NULL DEFAULT 'verified'::text

-- public.site_settings (4 columns)
--   key text NOT NULL
--   value jsonb NOT NULL DEFAULT '{}'::jsonb
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_by uuid

-- public.sponsored_leaderboard_entries (6 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   leaderboard_id uuid NOT NULL
--   student_name text NOT NULL
--   points integer NOT NULL DEFAULT 0
--   sort_order integer NOT NULL DEFAULT 0
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.sponsored_leaderboards (9 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   title text NOT NULL
--   program_name text NOT NULL
--   period_label text NOT NULL DEFAULT ''::text
--   enabled boolean NOT NULL DEFAULT false
--   published boolean NOT NULL DEFAULT false
--   sort_order integer NOT NULL DEFAULT 0
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.team_departments (11 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   name text NOT NULL
--   slug text NOT NULL
--   heading text NOT NULL DEFAULT ''::text
--   description text NOT NULL DEFAULT ''::text
--   blurb text NOT NULL DEFAULT ''::text
--   kind text NOT NULL DEFAULT 'department'::text
--   sort_order integer NOT NULL DEFAULT 0
--   visible boolean NOT NULL DEFAULT true
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()

-- public.team_members (17 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   name text NOT NULL
--   role text NOT NULL DEFAULT ''::text
--   department text NOT NULL DEFAULT ''::text
--   leadership_order integer NOT NULL DEFAULT 100
--   bio text NOT NULL DEFAULT ''::text
--   photo_url text
--   social_links jsonb NOT NULL DEFAULT '{}'::jsonb
--   status text NOT NULL DEFAULT 'draft'::text
--   sort_order integer NOT NULL DEFAULT 0
--   created_at timestamp with time zone NOT NULL DEFAULT now()
--   updated_at timestamp with time zone NOT NULL DEFAULT now()
--   member_code text NOT NULL DEFAULT ''::text
--   card_subtitle text NOT NULL DEFAULT ''::text
--   level text NOT NULL DEFAULT 'member'::text
--   accent text NOT NULL DEFAULT 'b'::text
--   photo_position text NOT NULL DEFAULT '50% 100%'::text

-- public.topic_suggestions (7 columns)
--   id uuid NOT NULL DEFAULT gen_random_uuid()
--   title text NOT NULL
--   track text NOT NULL DEFAULT 'General'::text
--   details text
--   votes integer NOT NULL DEFAULT 1
--   status text NOT NULL DEFAULT 'open'::text
--   created_at timestamp with time zone NOT NULL DEFAULT now()

-- ==============================================================================
-- 2. Active Row Level Security & Storage Policies (pg_policies)
-- ==============================================================================

-- public.admin_users
CREATE POLICY "admin_users_self_read" ON public.admin_users FOR SELECT TO authenticated USING (((user_id)::text = COALESCE((( SELECT auth.jwt() AS jwt) ->> 'sub'::text), ''::text)));
-- public.admin_whitelist_emails
CREATE POLICY "rbac_whitelist_manage" ON public.admin_whitelist_emails FOR ALL TO authenticated USING (has_perm('access'::text)) WITH CHECK (has_perm('access'::text));
CREATE POLICY "rbac_whitelist_self" ON public.admin_whitelist_emails FOR SELECT TO authenticated USING ((email = current_admin_email()));
-- public.attendance_records
CREATE POLICY "rbac_attendance_records_all" ON public.attendance_records FOR ALL TO authenticated USING (has_perm('attendance'::text)) WITH CHECK (has_perm('attendance'::text));
-- public.audit_logs
CREATE POLICY "rbac_audit_logs_insert" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK ((( SELECT is_admin() AS is_admin) AND ((actor_id IS NULL) OR (actor_id = safe_auth_uid()))));
CREATE POLICY "rbac_audit_logs_select" ON public.audit_logs FOR SELECT TO authenticated USING (has_perm('audit'::text));
-- public.blog_entries
CREATE POLICY "blog_entries_delete" ON public.blog_entries FOR DELETE TO authenticated USING (( SELECT has_perm('blog'::text) AS has_perm));
CREATE POLICY "blog_entries_insert" ON public.blog_entries FOR INSERT TO authenticated WITH CHECK (( SELECT has_perm('blog'::text) AS has_perm));
CREATE POLICY "blog_entries_select" ON public.blog_entries FOR SELECT TO anon,authenticated USING (((status = 'published'::text) OR ( SELECT has_perm('blog'::text) AS has_perm)));
CREATE POLICY "blog_entries_update" ON public.blog_entries FOR UPDATE TO authenticated USING (( SELECT has_perm('blog'::text) AS has_perm)) WITH CHECK (( SELECT has_perm('blog'::text) AS has_perm));
-- public.blog_series
CREATE POLICY "blog_series_public_read" ON public.blog_series FOR SELECT TO anon,authenticated USING ((status = 'published'::text));
CREATE POLICY "rbac_blog_series_all" ON public.blog_series FOR ALL TO authenticated USING (has_perm('blog'::text)) WITH CHECK (has_perm('blog'::text));
-- public.cert_audit_log
CREATE POLICY "cert_audit_log_select" ON public.cert_audit_log FOR SELECT TO authenticated USING (( SELECT has_perm('certificates'::text) AS has_perm));
-- public.certificate_configs
CREATE POLICY "rbac_certificate_configs_all" ON public.certificate_configs FOR ALL TO authenticated USING (( SELECT has_perm('certificates'::text) AS has_perm)) WITH CHECK (( SELECT has_perm('certificates'::text) AS has_perm));
-- public.certificate_global_settings
CREATE POLICY "rbac_certificate_global_settings_all" ON public.certificate_global_settings FOR ALL TO authenticated USING (has_perm('certificates'::text)) WITH CHECK (has_perm('certificates'::text));
-- public.certificate_templates
CREATE POLICY "rbac_certificate_templates_all" ON public.certificate_templates FOR ALL TO authenticated USING (has_perm('certificates'::text)) WITH CHECK (has_perm('certificates'::text));
-- public.community_points
CREATE POLICY "rbac_community_points_all" ON public.community_points FOR ALL TO authenticated USING (has_perm('leaderboard'::text)) WITH CHECK (has_perm('leaderboard'::text));
-- public.community_submissions
CREATE POLICY "community_submissions_admin_delete" ON public.community_submissions FOR DELETE TO authenticated USING ((has_perm('projects'::text) OR has_perm('blog'::text)));
CREATE POLICY "community_submissions_admin_select" ON public.community_submissions FOR SELECT TO authenticated USING ((has_perm('projects'::text) OR has_perm('blog'::text)));
CREATE POLICY "community_submissions_admin_update" ON public.community_submissions FOR UPDATE TO authenticated USING ((has_perm('projects'::text) OR has_perm('blog'::text))) WITH CHECK ((has_perm('projects'::text) OR has_perm('blog'::text)));
CREATE POLICY "community_submissions_anon_insert" ON public.community_submissions FOR INSERT TO anon,authenticated WITH CHECK (((status = 'pending'::text) AND (reviewer_note IS NULL) AND (reviewed_at IS NULL)));
-- public.credential_receipts
CREATE POLICY "rbac_credential_receipts_all" ON public.credential_receipts FOR ALL TO authenticated USING (has_perm('certificates'::text)) WITH CHECK (has_perm('certificates'::text));
-- public.easter_egg_participants
CREATE POLICY "rbac_easter_egg_participants_all" ON public.easter_egg_participants FOR ALL TO authenticated USING (has_perm('easter_eggs'::text)) WITH CHECK (has_perm('easter_eggs'::text));
-- public.easter_egg_prizes
CREATE POLICY "eep_public_read" ON public.easter_egg_prizes FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "rbac_easter_egg_prizes_all" ON public.easter_egg_prizes FOR ALL TO authenticated USING (has_perm('easter_eggs'::text)) WITH CHECK (has_perm('easter_eggs'::text));
-- public.easter_egg_settings
CREATE POLICY "ees_public_read" ON public.easter_egg_settings FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "rbac_easter_egg_settings_all" ON public.easter_egg_settings FOR ALL TO authenticated USING (has_perm('easter_eggs'::text)) WITH CHECK (has_perm('easter_eggs'::text));
-- public.easter_egg_wheel_state
CREATE POLICY "eews_public_read" ON public.easter_egg_wheel_state FOR SELECT TO anon,authenticated USING (true);
CREATE POLICY "rbac_easter_egg_wheel_state_all" ON public.easter_egg_wheel_state FOR ALL TO authenticated USING (has_perm('easter_eggs'::text)) WITH CHECK (has_perm('easter_eggs'::text));
-- public.event_certificates
CREATE POLICY "rbac_event_certificates_all" ON public.event_certificates FOR ALL TO authenticated USING (has_perm('certificates'::text)) WITH CHECK (has_perm('certificates'::text));
-- public.event_partners
CREATE POLICY "rbac_event_partners_all" ON public.event_partners FOR ALL TO authenticated USING (has_perm('certificates'::text)) WITH CHECK (has_perm('certificates'::text));
-- public.event_registrations
CREATE POLICY "rbac_event_registrations_all" ON public.event_registrations FOR ALL TO authenticated USING (has_perm('registrations'::text)) WITH CHECK (has_perm('registrations'::text));
-- public.event_waitlist
CREATE POLICY "event_waitlist_admin_delete" ON public.event_waitlist FOR DELETE TO authenticated USING ((has_perm('registrations'::text) OR has_perm('events'::text)));
CREATE POLICY "event_waitlist_admin_select" ON public.event_waitlist FOR SELECT TO authenticated USING ((has_perm('registrations'::text) OR has_perm('events'::text)));
CREATE POLICY "event_waitlist_admin_update" ON public.event_waitlist FOR UPDATE TO authenticated USING ((has_perm('registrations'::text) OR has_perm('events'::text))) WITH CHECK ((has_perm('registrations'::text) OR has_perm('events'::text)));
-- public.events
CREATE POLICY "events_public_read" ON public.events FOR SELECT TO anon,authenticated USING ((status = 'published'::text));
CREATE POLICY "rbac_events_all" ON public.events FOR ALL TO authenticated USING (has_perm('events'::text)) WITH CHECK (has_perm('events'::text));
-- public.id_cards
CREATE POLICY "id_cards_delete" ON public.id_cards FOR DELETE TO authenticated USING (( SELECT has_perm('id_studio'::text) AS has_perm));
CREATE POLICY "id_cards_insert" ON public.id_cards FOR INSERT TO authenticated WITH CHECK (( SELECT has_perm('id_studio'::text) AS has_perm));
CREATE POLICY "id_cards_select" ON public.id_cards FOR SELECT TO authenticated USING (( SELECT has_perm('id_studio'::text) AS has_perm));
CREATE POLICY "id_cards_update" ON public.id_cards FOR UPDATE TO authenticated USING (( SELECT has_perm('id_studio'::text) AS has_perm)) WITH CHECK (( SELECT has_perm('id_studio'::text) AS has_perm));
-- public.leaderboard_periods
CREATE POLICY "periods_public_read" ON public.leaderboard_periods FOR SELECT TO anon,authenticated USING (((enabled = true) AND (published = true)));
CREATE POLICY "rbac_leaderboard_periods_all" ON public.leaderboard_periods FOR ALL TO authenticated USING (has_perm('leaderboard'::text)) WITH CHECK (has_perm('leaderboard'::text));
-- public.point_rules
CREATE POLICY "point_rules_public_read" ON public.point_rules FOR SELECT TO anon,authenticated USING ((enabled = true));
CREATE POLICY "rbac_point_rules_all" ON public.point_rules FOR ALL TO authenticated USING (has_perm('leaderboard'::text)) WITH CHECK (has_perm('leaderboard'::text));
-- public.projects
CREATE POLICY "projects_public_select" ON public.projects FOR SELECT TO anon,authenticated USING ((status = 'published'::text));
CREATE POLICY "rbac_projects_all" ON public.projects FOR ALL TO authenticated USING (has_perm('projects'::text)) WITH CHECK (has_perm('projects'::text));
-- public.public_main_leaderboard_cache
CREATE POLICY "public_main_leaderboard_cache_read" ON public.public_main_leaderboard_cache FOR SELECT TO anon,authenticated USING (true);
-- public.resource_link_reports
CREATE POLICY "resource_link_reports_admin_delete" ON public.resource_link_reports FOR DELETE TO authenticated USING (has_perm('resources'::text));
CREATE POLICY "resource_link_reports_admin_select" ON public.resource_link_reports FOR SELECT TO authenticated USING (has_perm('resources'::text));
CREATE POLICY "resource_link_reports_admin_update" ON public.resource_link_reports FOR UPDATE TO authenticated USING (has_perm('resources'::text)) WITH CHECK (has_perm('resources'::text));
CREATE POLICY "resource_link_reports_anon_insert" ON public.resource_link_reports FOR INSERT TO anon,authenticated WITH CHECK ((status = 'open'::text));
-- public.resources
CREATE POLICY "rbac_resources_all" ON public.resources FOR ALL TO authenticated USING (has_perm('resources'::text)) WITH CHECK (has_perm('resources'::text));
CREATE POLICY "resources_public_read" ON public.resources FOR SELECT TO anon,authenticated USING ((status = 'published'::text));
-- public.site_settings
CREATE POLICY "public_read_site_settings" ON public.site_settings FOR SELECT TO anon,authenticated USING ((key = ANY (ARRAY['social_links'::text, 'contact_email'::text, 'secondary_contact_email'::text, 'community_intro'::text, 'homepage_copy'::text, 'brand_logo_url'::text, 'announcement_bar'::text, 'event_categories'::text, 'member_profile_overrides'::text, 'page_visibility'::text, 'leaderboard_enabled'::text, 'home_tracks'::text, 'events_placeholder'::text, 'team_page'::text, 'home_blog_series'::text, 'discord_preview'::text, 'studio_tools'::text])));
CREATE POLICY "rbac_site_settings_select" ON public.site_settings FOR SELECT TO authenticated USING (( SELECT has_site_setting_perm(site_settings.key) AS has_site_setting_perm));
CREATE POLICY "rbac_site_settings_write" ON public.site_settings FOR ALL TO authenticated USING (has_site_setting_perm(key)) WITH CHECK (has_site_setting_perm(key));
-- public.sponsored_leaderboard_entries
CREATE POLICY "rbac_sponsored_leaderboard_entries_all" ON public.sponsored_leaderboard_entries FOR ALL TO authenticated USING (has_perm('leaderboard'::text)) WITH CHECK (has_perm('leaderboard'::text));
CREATE POLICY "sponsored_entries_public_read" ON public.sponsored_leaderboard_entries FOR SELECT TO anon,authenticated USING ((EXISTS ( SELECT 1
   FROM sponsored_leaderboards l
  WHERE ((l.id = sponsored_leaderboard_entries.leaderboard_id) AND (l.enabled = true) AND (l.published = true)))));
-- public.sponsored_leaderboards
CREATE POLICY "rbac_sponsored_leaderboards_all" ON public.sponsored_leaderboards FOR ALL TO authenticated USING (has_perm('leaderboard'::text)) WITH CHECK (has_perm('leaderboard'::text));
CREATE POLICY "sponsored_public_read" ON public.sponsored_leaderboards FOR SELECT TO anon,authenticated USING (((enabled = true) AND (published = true)));
-- public.team_departments
CREATE POLICY "rbac_team_departments_all" ON public.team_departments FOR ALL TO authenticated USING (has_perm('team'::text)) WITH CHECK (has_perm('team'::text));
CREATE POLICY "team_departments_public_read" ON public.team_departments FOR SELECT TO anon,authenticated USING ((visible = true));
-- public.team_members
CREATE POLICY "rbac_team_members_all" ON public.team_members FOR ALL TO authenticated USING (has_perm('team'::text)) WITH CHECK (has_perm('team'::text));
CREATE POLICY "team_public_read" ON public.team_members FOR SELECT TO anon,authenticated USING ((status = 'published'::text));
-- public.topic_suggestions
CREATE POLICY "topic_suggestions_admin_delete" ON public.topic_suggestions FOR DELETE TO authenticated USING (has_perm('events'::text));
CREATE POLICY "topic_suggestions_admin_select" ON public.topic_suggestions FOR SELECT TO authenticated USING (has_perm('events'::text));
CREATE POLICY "topic_suggestions_admin_update" ON public.topic_suggestions FOR UPDATE TO authenticated USING (has_perm('events'::text)) WITH CHECK (has_perm('events'::text));
CREATE POLICY "topic_suggestions_anon_insert" ON public.topic_suggestions FOR INSERT TO anon,authenticated WITH CHECK (((status = 'open'::text) AND (votes = 1)));
CREATE POLICY "topic_suggestions_public_select" ON public.topic_suggestions FOR SELECT TO anon,authenticated USING ((status = ANY (ARRAY['open'::text, 'planned'::text, 'done'::text])));
-- storage.objects
CREATE POLICY "brand_portal_owner_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'brand-portal-assets'::text) AND has_perm('brand_portal_manage'::text)));
CREATE POLICY "brand_portal_owner_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'brand-portal-assets'::text) AND has_perm('brand_portal_manage'::text)));
CREATE POLICY "brand_portal_owner_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'brand-portal-assets'::text) AND has_perm('brand_portal_manage'::text))) WITH CHECK (((bucket_id = 'brand-portal-assets'::text) AND has_perm('brand_portal_manage'::text)));
CREATE POLICY "brand_portal_read" ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'brand-portal-assets'::text) AND (has_perm('brand_portal'::text) OR has_perm('brand_portal_manage'::text))));
CREATE POLICY "cert_logos_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'certificate-logos'::text) AND ( SELECT has_perm('certificates'::text) AS has_perm)));
CREATE POLICY "cert_logos_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'certificate-logos'::text) AND ( SELECT has_perm('certificates'::text) AS has_perm)));
CREATE POLICY "cert_logos_select" ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'certificate-logos'::text) AND ( SELECT has_perm('certificates'::text) AS has_perm)));
CREATE POLICY "cert_logos_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'certificate-logos'::text) AND ( SELECT has_perm('certificates'::text) AS has_perm))) WITH CHECK (((bucket_id = 'certificate-logos'::text) AND ( SELECT has_perm('certificates'::text) AS has_perm)));
CREATE POLICY "event_banners_admin_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'event-banners'::text) AND ( SELECT has_perm('events'::text) AS has_perm)));
CREATE POLICY "event_banners_admin_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'event-banners'::text) AND ( SELECT has_perm('events'::text) AS has_perm)));
CREATE POLICY "event_banners_admin_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'event-banners'::text) AND ( SELECT has_perm('events'::text) AS has_perm))) WITH CHECK (((bucket_id = 'event-banners'::text) AND ( SELECT has_perm('events'::text) AS has_perm)));
CREATE POLICY "event_banners_public_read" ON storage.objects FOR SELECT TO anon,authenticated USING ((bucket_id = 'event-banners'::text));
CREATE POLICY "id_cards_storage_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'id-card-assets'::text) AND ( SELECT has_perm('id_studio'::text) AS has_perm)));
CREATE POLICY "id_cards_storage_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'id-card-assets'::text) AND ( SELECT has_perm('id_studio'::text) AS has_perm)));
CREATE POLICY "id_cards_storage_select" ON storage.objects FOR SELECT TO authenticated USING (((bucket_id = 'id-card-assets'::text) AND ( SELECT has_perm('id_studio'::text) AS has_perm)));
CREATE POLICY "id_cards_storage_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'id-card-assets'::text) AND ( SELECT has_perm('id_studio'::text) AS has_perm))) WITH CHECK (((bucket_id = 'id-card-assets'::text) AND ( SELECT has_perm('id_studio'::text) AS has_perm)));
CREATE POLICY "resource_files_admin_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'resource-files'::text) AND ( SELECT has_perm('resources'::text) AS has_perm)));
CREATE POLICY "resource_files_admin_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'resource-files'::text) AND ( SELECT has_perm('resources'::text) AS has_perm)));
CREATE POLICY "resource_files_admin_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'resource-files'::text) AND ( SELECT has_perm('resources'::text) AS has_perm))) WITH CHECK (((bucket_id = 'resource-files'::text) AND ( SELECT has_perm('resources'::text) AS has_perm)));
CREATE POLICY "resource_files_public_read" ON storage.objects FOR SELECT TO anon,authenticated USING ((bucket_id = 'resource-files'::text));
CREATE POLICY "site_assets_admin_delete" ON storage.objects FOR DELETE TO authenticated USING (((bucket_id = 'site-assets'::text) AND (( SELECT has_perm('events'::text) AS has_perm) OR ( SELECT has_perm('team'::text) AS has_perm) OR ( SELECT has_perm('blog'::text) AS has_perm) OR ( SELECT has_perm('projects'::text) AS has_perm) OR ( SELECT has_perm('resources'::text) AS has_perm) OR ( SELECT has_perm('certificates'::text) AS has_perm) OR ( SELECT has_perm('settings'::text) AS has_perm))));
CREATE POLICY "site_assets_admin_insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK (((bucket_id = 'site-assets'::text) AND (( SELECT has_perm('events'::text) AS has_perm) OR ( SELECT has_perm('team'::text) AS has_perm) OR ( SELECT has_perm('blog'::text) AS has_perm) OR ( SELECT has_perm('projects'::text) AS has_perm) OR ( SELECT has_perm('resources'::text) AS has_perm) OR ( SELECT has_perm('certificates'::text) AS has_perm) OR ( SELECT has_perm('settings'::text) AS has_perm))));
CREATE POLICY "site_assets_admin_update" ON storage.objects FOR UPDATE TO authenticated USING (((bucket_id = 'site-assets'::text) AND (( SELECT has_perm('events'::text) AS has_perm) OR ( SELECT has_perm('team'::text) AS has_perm) OR ( SELECT has_perm('blog'::text) AS has_perm) OR ( SELECT has_perm('projects'::text) AS has_perm) OR ( SELECT has_perm('resources'::text) AS has_perm) OR ( SELECT has_perm('certificates'::text) AS has_perm) OR ( SELECT has_perm('settings'::text) AS has_perm)))) WITH CHECK (((bucket_id = 'site-assets'::text) AND (( SELECT has_perm('events'::text) AS has_perm) OR ( SELECT has_perm('team'::text) AS has_perm) OR ( SELECT has_perm('blog'::text) AS has_perm) OR ( SELECT has_perm('projects'::text) AS has_perm) OR ( SELECT has_perm('resources'::text) AS has_perm) OR ( SELECT has_perm('certificates'::text) AS has_perm) OR ( SELECT has_perm('settings'::text) AS has_perm))));
CREATE POLICY "site_assets_public_read" ON storage.objects FOR SELECT TO anon,authenticated USING ((bucket_id = 'site-assets'::text));
