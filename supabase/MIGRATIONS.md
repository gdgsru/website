# Supabase Migration Reconciliation & Safe Change Guide

> **Verified against live Postgres (`isfhqbytrbilceqddnll` · Postgres 17 · `ap-southeast-1`) on 2026-12-29.**

If you are modifying the database for the first time, **read this document before running any SQL or CLI command.**

---

## Why This Document Exists (The 3 Drift Gaps)

This repository and the live Supabase database **are both healthy and in sync in actual schema**, but **`supabase_migrations.schema_migrations` does NOT match `supabase/migrations/*.sql` 1-for-1**:

1. **Oct 9–20, 2026 (Baseline Squashed):** `schema_migrations` contains **13 early migrations** (`20261009143412` → `20261020181457`) that were squashed into `supabase/full-setup.sql` instead of kept as individual files in `supabase/migrations/`.
2. **Oct 23 – Dec 28, 2026 (SQL Editor Manual Applies):** **34 migration files** in `supabase/migrations/` were applied directly in **Supabase → SQL Editor**, so their schema changes are live in Postgres even though they are **not** recorded in `schema_migrations`.
3. **Dec 28, 2026 (MCP UTC Timestamp Aliases):** Two security-hardening migrations applied via Supabase MCP were recorded under server-generated UTC timestamps rather than the repo filenames:
   - Live `20261228154044_security_hardening_batch1` ↔ Repo `20261228210500_security_hardening_batch1.sql`
   - Live `20261228154317_enable_rls_certificate_secret` ↔ Repo `20261228211500_enable_rls_certificate_secret.sql`

> **CRITICAL RULE:** **Do NOT run `supabase db push` blindly** and **do NOT re-run `supabase/full-setup.sql` on the live database.** Doing either will fail on already-existing objects or overwrite newer Auth0/RBAC definitions.

---

## Where to Look for Ground Truth

| File | Role |
|---|---|
| [`live-schema-reference.sql`](live-schema-reference.sql) | **Actual live schema snapshot** (all 50 relations in `public`/`private`, columns/types/defaults, and all active RLS + storage policies extracted directly from Postgres `pg_catalog` on 2026-12-29). Read-only reference — do not execute. |
| [`migrations/`](migrations/) | Historical + forward SQL migrations (`36` files). Treat as the change log after Oct 20, 2026. |
| [`full-setup.sql`](full-setup.sql) | **Fresh-project bootstrap snapshot only.** Not a 1:1 mirror of live Postgres — always apply newer migrations from `migrations/` afterward. |
| `run-in-sql-editor.sql` / `sync-public-site-data.sql` | **Deprecated snapshots.** Do NOT run on live DB (contain pre-RBAC / pre-Auth0 helpers). |

---

## Live `supabase_migrations.schema_migrations` (15 Tracked Rows)

| Version (Live) | Name | Repo Mapping |
|---|---|---|
| `20261009143412` | `initial_gdg_website_schema` | Squashed into `full-setup.sql` |
| `20261009143431` | `secure_leaderboard_cache_and_indexes` | Squashed into `full-setup.sql` |
| `20261009143447` | `tighten_browser_table_grants` | Squashed into `full-setup.sql` |
| `20261012112600` | `upgrade_gdg_sru_site_schema_20261012` | Squashed into `full-setup.sql` |
| `20261012112824` | `harden_public_views_and_admin_policies_20261012` | Squashed into `full-setup.sql` |
| `20261012113104` | `split_admin_policies_for_least_privilege_20261012` | Squashed into `full-setup.sql` |
| `20261020130545` | `on_demand_certificates` | Squashed into `full-setup.sql` |
| `20261020130605` | `harden_certificate_claims_and_roster_import` | Squashed into `full-setup.sql` |
| `20261020130622` | `team_order_and_department_names` | Squashed into `full-setup.sql` |
| `20261020130636` | `remove_season` | Squashed into `full-setup.sql` |
| `20261020130654` | `roll_number_identifiers` | Squashed into `full-setup.sql` |
| `20261020130708` | `signatories_retention_home_tracks` | Squashed into `full-setup.sql` |
| `20261020181457` | `blog_series` | Squashed into `full-setup.sql` |
| `20261228154044` | `security_hardening_batch1` | Matches repo `20261228210500_security_hardening_batch1.sql` |
| `20261228154317` | `enable_rls_certificate_secret` | Matches repo `20261228211500_enable_rls_certificate_secret.sql` |

---

## Repo `supabase/migrations/*.sql` (36 Files)

| File | Live Status | Notes |
|---|---|---|
| `20261023130000_certificate_redesign.sql` | Applied via SQL Editor *(RPCs superseded)* | Tables (`event_certificates`, `event_partners`, `credential_receipts`, `certificate_global_settings`) remain live; `claim`/`list`/`verify` RPCs superseded by `20261024100000`. |
| `20261023130100_certificate_rls.sql` | Applied via SQL Editor | RLS later tightened by `20261228210500`. |
| `20261024100000_consolidate_certificate_claims.sql` | **Live active cert RPCs** | Defines live `claim_certificate`, `list_certificate_events`, and `verify_certificate` (attendance-based deterministic IDs). |
| `20261024170000_add_speaker_to_events.sql` | Applied via SQL Editor | Adds `events.speaker`. |
| `20261024180000_event_tiers_and_announcement.sql` | Applied via SQL Editor | Event tiers, announcement bar, `event-banners` bucket. |
| `20261025010000_add_verified_to_community_points.sql` | Applied via SQL Editor | Verified live: `refresh_public_main_leaderboard_cache()` filters `cp.verified`. |
| `20261025120000_easter_egg_hunt.sql` | Applied via SQL Editor | Easter Egg tables. |
| `20261025130000_easter_egg_wheel.sql` | Applied via SQL Editor | Wheel state & RPCs (upgraded in `20261228210500` with `FOR UPDATE` lock + RBAC). |
| `20261025140000_easter_egg_console.sql` | Applied via SQL Editor | Launch-day console RPCs. |
| `20261025150000_event_rsvp_platform.sql` | Applied via SQL Editor | `rsvp_platform` field on `events`. |
| `20261027120000_member_profiles.sql` | Applied via SQL Editor | `member_profiles` table & `get_member_stats`. |
| `20261028090000_member_profiles_admin.sql` | Applied via SQL Editor | Admin member RPCs (upgraded in `20261228210500`). |
| `20261028210000_member_profiles_editor.sql` | Applied via SQL Editor | Profile editor RPCs (upgraded in `20261228210500`). |
| `20261028213000_resolve_linter_advisories.sql` | Applied via SQL Editor | Earlier security/perf linter fixes. |
| `20261215120000_event_registrations.sql` | Applied via SQL Editor | `event_registrations` table & boarding-pass RPCs. |
| `20261221120000_phase2_features.sql` | Applied via SQL Editor | `projects`, event recap columns, resource freshness. |
| `20261221130000_admin_auth_whitelist.sql` | Applied via SQL Editor | `admin_whitelist_emails` & Auth0 `public.is_admin()`. |
| `20261221140000_admin_rbac_permissions.sql` | Applied via SQL Editor | `has_perm()`, `is_owner()`, `has_site_setting_perm()`. |
| `20261221160000_public_settings_and_wheel_rls.sql` | Applied via SQL Editor | `public_site_settings`, wheel number RPC. |
| `20261221170000_fix_auth0_uuid_triggers.sql` | Applied via SQL Editor | `public.safe_auth_uid()` for non-UUID Auth0 `sub`. |
| `20261222120000_public_settings_home_blog_series.sql` | Applied via SQL Editor | Adds `home_blog_series` to `public_site_settings`. |
| `20261222140000_fix_register_for_event_pii_leak.sql` | Applied via SQL Editor | Blocks PII/ticket leak on duplicate email. |
| `20261222150000_lock_down_member_stats_and_credentials.sql` | Applied via SQL Editor | Removes attendance/credential leaks from `get_member_stats`. |
| `20261223120000_student_ux_features.sql` | Applied via SQL Editor | `event_waitlist`, `community_submissions`, `resource_link_reports`, `topic_suggestions`. |
| `20261223130000_native_blog_posts.sql` | Applied via SQL Editor | `body_md`, `reading_time_min`, `published_at` on `blog_entries`. |
| `20261223131000_seed_build_in_public_blogs.sql` | Applied via SQL Editor | Seeds Build in Public articles. |
| `20261226100000_discord_preview_setting.sql` | Applied via SQL Editor | Adds `discord_preview` to `public_site_settings`. |
| `20261228120000_brand_portal_private_bucket.sql` | Applied via SQL Editor | Private `brand-portal-assets` bucket. |
| `20261228130000_fix_security_advisor_advisories.sql` | Applied via SQL Editor | Security advisor fixes. |
| `20261228131000_fix_blog_entries_rls_duplicates.sql` | Applied via SQL Editor | Drops duplicate `blog_entries` policies. |
| `20261228140000_brand_portal_manage_perm.sql` | Applied via SQL Editor | `brand_portal_manage` permission. |
| `20261228150000_id_card_portal.sql` | Applied via SQL Editor | `public.id_cards` + private `id-card-assets` bucket. |
| `20261228160000_studio_tools_setting.sql` | Applied via SQL Editor | Adds `studio_tools` to `public_site_settings`. |
| `20261228210500_security_hardening_batch1.sql` | **Applied via MCP** (`20261228154044`) | RBAC storage/table hardening, fail-closed `has_perm('')`, 11 RPC upgrades, MIME limits, FK index. |
| `20261228211500_enable_rls_certificate_secret.sql` | **Applied via MCP** (`20261228154317`) | Enables RLS on `private.certificate_secret`. |
| `20261228213700_drop_empty_legacy_tables.sql` | Applied via SQL Editor | Verified live: all 10 `legacy_*_20261012` tables dropped (`37` public base tables remain). |

---

## Safe Procedure for Future Schema Changes

1. **Inspect current state first** in [`live-schema-reference.sql`](live-schema-reference.sql) — never guess from `full-setup.sql`.
2. **Write an idempotent migration** in `supabase/migrations/YYYYMMDDHHMMSS_short_description.sql` (`if not exists`, `create or replace`, explicit `set search_path = ''`).
3. **Auth0 rules:** Never use raw `auth.uid()` — use `public.safe_auth_uid()` or `public.has_perm('<section>')` / `public.is_owner()`. Keep `private.is_admin()` and `public.is_org_admin()` delegating to `public.is_admin()`.
4. **Apply via Supabase SQL Editor (or MCP `apply_migration`)**, then immediately verify:
   - Run `SELECT` checks against `information_schema` / `pg_policies`.
   - Run **Supabase Advisors** (`security` and `performance`) and confirm `0` new critical/warning findings.
5. **Re-run live snapshot & update this table** whenever tables, views, RPCs, or RLS policies change.
6. **Optional future cleanup (requires deliberate planning):** To make `supabase db push` work seamlessly again, generate a single `supabase db dump --schema public,private` baseline and mark earlier timestamps via `supabase migration repair --status applied` on a staging branch first.
