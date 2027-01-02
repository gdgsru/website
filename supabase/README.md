# Supabase Database & Edge Functions

Schema, migrations, Row Level Security (RLS), and Edge Functions for **GDG on Campus SR University**.

## Folder Contents
| Path | Purpose |
|---|---|
| [`migrations.md`](migrations.md) | **Start here** — reconciles tracked `schema_migrations` vs repo SQL files and lists safe change rules |
| [`live-schema-reference.sql`](live-schema-reference.sql) | Read-only live schema snapshot extracted from Postgres `pg_catalog` (do not execute) |
| `migrations/` | 39 timestamped SQL migrations (do not run `supabase db push` blind) |
| `functions/` | 3 Edge Functions: `claim-certificate`, `fetch-blog-metadata`, `purge-expired-certificate-data` (deploy steps in [../docs/deployment.md](../docs/deployment.md)) |
| `full-setup.sql` | Fresh-project bootstrap snapshot only — **never** run on live |
| `sample-event-setup.sql` | Optional sample workshop + registration helper |
| `run-in-sql-editor.sql` | Deprecated historical snapshot — do **not** run |
| `sync-public-site-data.sql` | Deprecated historical snapshot — do **not** run |

## High-Level Data & Auth Conventions
- All `public` tables enforce **Row Level Security (RLS)**.
- Organizer access is whitelist-only (see [../docs/auth0.md](../docs/auth0.md)).
- **Auth0 compatibility:** Auth0 `sub` values are text strings, not UUIDs. Always use `public.safe_auth_uid()` instead of raw `auth.uid()` in triggers, functions, and policies.
- **Public settings allowlist:** Browser reads flow strictly through `public.public_site_settings` — never expose secrets or member-badge unlock codes there.
- **Certificate RPC lineage:** Live `claim_certificate`, `list_certificate_events`, and `verify_certificate` come from `migrations/20261024100000_consolidate_certificate_claims.sql` (deterministic attendance-based credential IDs via `private.credential_for_key()`). Preserve `private.norm_name`, `private.norm_roll`, `private.attendee_key`, and `private.credential_for_key`.
