# Supabase Database & Edge Functions

This folder holds the schema, Row Level Security (RLS) policies, RPC functions, and Edge Functions for the GDG SRU platform.

## Folder Contents
- **`migrations/`** — **23** ordered, timestamped SQL migrations (source of truth). Run new migrations in chronological order inside **Supabase → SQL Editor**.
- **`functions/`** — Supabase Edge Functions (`claim-certificate`, `fetch-blog-metadata`, `purge-expired-certificate-data`).
- **`full-setup.sql`** — Bootstrap script for a brand-new Supabase project (apply newer migrations in `migrations/` afterward).
- **`run-in-sql-editor.sql`** — Consolidated historical helper snapshot.
- **`sample-event-setup.sql`** — Optional sample workshop + registration schema helper.
- **`sync-public-site-data.sql`** — Optional content sync helper for seeding public defaults.

## Key Security & Auth0 Rules
- All `public` tables enforce **Row Level Security (RLS)**.
- Admin access is whitelist-only via `public.admin_whitelist_emails` and `public.admin_users`, with granular per-tab permissions enforced by `public.has_perm('<section>')` and `public.is_owner()`.
- **Auth0 JWT compatibility:** Auth0 `sub` values are text strings (e.g. `google-oauth2|...`), never UUIDs. Always use `public.safe_auth_uid()` instead of raw `auth.uid()` in triggers, RPCs, and RLS policies.
- Public settings are exposed strictly through `public.public_site_settings` (currently includes `page_visibility`, `home_blog_series`, `home_tracks`, `leaderboard_enabled`, `events_placeholder`, `team_page`, etc. — never add secrets or `member_badge_passcodes` to its allowlist).
