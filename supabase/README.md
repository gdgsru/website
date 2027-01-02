# Supabase Database & Edge Functions

This folder holds the schema, Row Level Security (RLS) policies, RPC functions, and Edge Functions for the GDG on Campus SRU platform.

## Folder Contents
- **[`MIGRATIONS.md`](MIGRATIONS.md)** — **Start here.** Exact reconciliation of all `16` tracked `schema_migrations` rows vs all `39` files in `migrations/`, plus the 3 drift gaps and safe change rules.
- **[`live-schema-reference.sql`](live-schema-reference.sql)** — **Ground-truth live schema snapshot** (read-only DDL extracted from live Postgres `pg_catalog` on 2026-12-29: all tables/views/columns and active RLS + storage policies).
- **`migrations/`** — **39** ordered, timestamped SQL migrations (change log after Oct 20, 2026; do **not** run `supabase db push` blind — see `MIGRATIONS.md`).
- **`functions/`** — Supabase Edge Functions (all 3 live): `claim-certificate` (v15, incl. `H-18` signed URLs), `fetch-blog-metadata` (v7, Auth0 + Supabase JWT via `has_perm('blog')`), `purge-expired-certificate-data` (v2, `POST` + `x-cron-secret`).
- **`full-setup.sql`** — **Historical bootstrap snapshot only** (not a 1:1 live mirror; apply newer migrations afterward).
- **`run-in-sql-editor.sql`** — **Deprecated historical snapshot** (contains pre-RBAC storage policies — do NOT run on live DB).
- **`sample-event-setup.sql`** — Optional sample workshop + registration schema helper.
- **`sync-public-site-data.sql`** — **Deprecated historical snapshot** (contains pre-Auth0 helpers — do NOT re-run on live DB).

## Key Security & Auth0 Rules
- All `public` tables enforce **Row Level Security (RLS)**.
- Admin access is whitelist-only via `public.admin_whitelist_emails` and `public.admin_users`, with granular per-tab permissions enforced by `public.has_perm('<section>')` and `public.is_owner()`.
- **Auth0 JWT compatibility:** Auth0 `sub` values are text strings (e.g. `google-oauth2|...`), never UUIDs. Always use `public.safe_auth_uid()` instead of raw `auth.uid()` in triggers, RPCs, and RLS policies.
- Public settings are exposed strictly through `public.public_site_settings` (currently includes `page_visibility`, `home_blog_series`, `home_tracks`, `leaderboard_enabled`, `events_placeholder`, `team_page`, etc. — never add secrets or `member_badge_passcodes` to its allowlist).
- **Certificate RPC Lineage:** Live production `claim_certificate`, `list_certificate_events`, and `verify_certificate` run the **`20261024100000_consolidate_certificate_claims.sql`** definitions (attendance-based deterministic credential IDs via `private.credential_for_key()`), NOT the earlier `20261023130000_certificate_redesign.sql` `event_certificates`/`credential_receipts` definitions. Both migrations are preserved as history — never alter `private.norm_name`, `private.norm_roll`, `private.attendee_key`, or `private.credential_for_key`.
