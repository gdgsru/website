# Migration Reconciliation & Safe Change Procedure

> Reconciled against live Postgres (`isfhqbytrbilceqddnll` · PostgreSQL 17 · `ap-southeast-1`) as of **2026-12-31**. Note: live row counts and dashboard versions should always be re-checked directly in Supabase.

## Why Repo Files and `schema_migrations` Differ

Schema changes are healthy, but `supabase_migrations.schema_migrations` (**16 tracked rows**) does not match `supabase/migrations/*.sql` (**39 files**) 1-for-1:

1. **Oct 9–20, 2026 (Squashed baseline):** 13 early migrations (`20261009143412` → `20261020181457`) were squashed into `full-setup.sql` instead of kept as individual files.
2. **Oct 23 – Dec 30, 2026 (SQL Editor applies):** 36 migration files were applied directly in **Supabase → SQL Editor**, so their schema changes are live without rows in `schema_migrations`.
3. **Dec 28 & Dec 31, 2026 (MCP UTC timestamp aliases):** 3 migrations applied via Supabase MCP were recorded under server-generated UTC timestamps instead of repo filenames:
   - Live `20261228154044` ↔ Repo `20261228210500_security_hardening_batch1.sql`
   - Live `20261228154317` ↔ Repo `20261228211500_enable_rls_certificate_secret.sql`
   - Live `20261231090257` ↔ Repo `20261231143000_fix_blog_entries_anon_select_rls.sql`

> **Rule:** Never run `supabase db push` blindly and never re-run `full-setup.sql` on a live database.

## Live `supabase_migrations.schema_migrations` (16 Rows)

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
| `20261228154044` | `security_hardening_batch1` | Matches `20261228210500_security_hardening_batch1.sql` |
| `20261228154317` | `enable_rls_certificate_secret` | Matches `20261228211500_enable_rls_certificate_secret.sql` |
| `20261231090257` | `fix_blog_entries_anon_select_rls` | Matches `20261231143000_fix_blog_entries_anon_select_rls.sql` |

## Repo `supabase/migrations/*.sql` (39 Files)

| File | Apply Method | Summary |
|---|---|---|
| `20261023130000_certificate_redesign.sql` | SQL Editor | Certificate tables (`event_certificates`, `event_partners`, `credential_receipts`, `certificate_global_settings`); RPCs superseded by `20261024100000` |
| `20261023130100_certificate_rls.sql` | SQL Editor | Baseline certificate RLS |
| `20261024100000_consolidate_certificate_claims.sql` | SQL Editor | **Active** `claim_certificate`, `list_certificate_events`, and `verify_certificate` RPCs |
| `20261024170000_add_speaker_to_events.sql` | SQL Editor | Adds `events.speaker` |
| `20261024180000_event_tiers_and_announcement.sql` | SQL Editor | Event tiers, announcement bar, `event-banners` bucket |
| `20261025010000_add_verified_to_community_points.sql` | SQL Editor | Adds `verified` flag for leaderboard filtering |
| `20261025120000_easter_egg_hunt.sql` | SQL Editor | Easter Egg Hunt tables |
| `20261025130000_easter_egg_wheel.sql` | SQL Editor | Prize wheel state & RPCs |
| `20261025140000_easter_egg_console.sql` | SQL Editor | Easter Egg launch-day console RPCs |
| `20261025150000_event_rsvp_platform.sql` | SQL Editor | Adds `events.rsvp_platform` |
| `20261027120000_member_profiles.sql` | SQL Editor | `member_profiles` table & public `get_member_stats` |
| `20261028090000_member_profiles_admin.sql` | SQL Editor | Hidden flag & organizer member profile management |
| `20261028210000_member_profiles_editor.sql` | SQL Editor | Member profile editor RPCs |
| `20261028213000_resolve_linter_advisories.sql` | SQL Editor | Earlier security/performance advisor fixes |
| `20261215120000_event_registrations.sql` | SQL Editor | `event_registrations` & boarding-pass RPCs |
| `20261221120000_phase2_features.sql` | SQL Editor | `projects`, event recap columns, resource freshness |
| `20261221130000_admin_auth_whitelist.sql` | SQL Editor | `admin_whitelist_emails` & Auth0 verification |
| `20261221140000_admin_rbac_permissions.sql` | SQL Editor | Granular organizer permission framework |
| `20261221160000_public_settings_and_wheel_rls.sql` | SQL Editor | `public_site_settings` view & wheel protections |
| `20261221170000_fix_auth0_uuid_triggers.sql` | SQL Editor | `public.safe_auth_uid()` for non-UUID Auth0 `sub` |
| `20261222120000_public_settings_home_blog_series.sql` | SQL Editor | Exposes `home_blog_series` on `public_site_settings` |
| `20261222140000_fix_register_for_event_pii_leak.sql` | SQL Editor | Protects duplicate registrations in `register_for_event` |
| `20261222150000_lock_down_member_stats_and_credentials.sql` | SQL Editor | Tightens `get_member_stats` public output |
| `20261223120000_student_ux_features.sql` | SQL Editor | Waitlist, community submissions, broken-link reports, topic suggestions |
| `20261223130000_native_blog_posts.sql` | SQL Editor | Native Markdown fields on `blog_entries` |
| `20261223131000_seed_build_in_public_blogs.sql` | SQL Editor | Seeds initial Build in Public entries |
| `20261226100000_discord_preview_setting.sql` | SQL Editor | Exposes `discord_preview` on `public_site_settings` |
| `20261228120000_brand_portal_private_bucket.sql` | SQL Editor | Private `brand-portal-assets` bucket |
| `20261228130000_fix_security_advisor_advisories.sql` | SQL Editor | Security advisor fixes |
| `20261228131000_fix_blog_entries_rls_duplicates.sql` | SQL Editor | Removes duplicate `blog_entries` policies |
| `20261228140000_brand_portal_manage_perm.sql` | SQL Editor | Brand Portal management permission |
| `20261228150000_id_card_portal.sql` | SQL Editor | `public.id_cards` & private `id-card-assets` bucket |
| `20261228160000_studio_tools_setting.sql` | SQL Editor | Exposes `studio_tools` on `public_site_settings` |
| `20261228210500_security_hardening_batch1.sql` | MCP (`20261228154044`) | Storage/table hardening, RPC updates, MIME limits, FK index |
| `20261228211500_enable_rls_certificate_secret.sql` | MCP (`20261228154317`) | Enables RLS on `private.certificate_secret` |
| `20261228213700_drop_empty_legacy_tables.sql` | SQL Editor | Drops 10 empty legacy archive tables |
| `20261230183000_fix_whitelist_privilege_escalation.sql` | SQL Editor | Tightens whitelist write path & adds audit logging |
| `20261230183500_security_hardening_batch2.sql` | SQL Editor | Retention purge update, explicit `search_path`, validation constraints |
| `20261231143000_fix_blog_entries_anon_select_rls.sql` | MCP (`20261231090257`) | Role-scopes `blog_entries` read policies for anonymous blog visitors |

## Safe Procedure for Future Changes
1. Check [`live-schema-reference.sql`](live-schema-reference.sql) before authoring SQL — do not rely on `full-setup.sql`.
2. Add an idempotent file in `supabase/migrations/YYYYMMDDHHMMSS_short_description.sql` with explicit `set search_path = ''`.
3. Use `public.safe_auth_uid()` (never raw `auth.uid()`).
4. Apply via Supabase SQL Editor (or MCP `apply_migration`), then verify via SQL checks and **Supabase Advisors**.
5. Refresh `live-schema-reference.sql` and add a row to the table above.
6. *Optional future cleanup:* to re-enable `supabase db push`, generate a single baseline dump and reconcile timestamps on a staging branch first via `supabase migration repair --status applied`.
