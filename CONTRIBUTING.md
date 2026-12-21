# Contributing to GDG SRU Website

Thanks for helping build the GDG on Campus SR University web platform!

## Workflow
1. Create or work on a feature branch (e.g. `feat/short-name` or `fix/short-name`).
2. Keep edits scoped to `cloudflare-pages-site/`, `supabase/migrations/`, `docs/`, or `scripts/`.
3. Never commit secrets, `.env` files, zip archives, raw CSV exports (`verified_responses.csv`), or scratch screenshots.
4. Open a pull request against `main` using the PR template checklist.

## Key Conventions
- **Asset Cache-Busting:** All HTML references to the same `/assets/css/*` or `/assets/js/*` file must share the exact same `?v=...` query string (enforced by `.github/workflows/ci.yml`).
- **Service Worker:** When changing core public scripts or adding shared assets, bump `CACHE_NAME` in `cloudflare-pages-site/sw.js`.
- **Supabase Migrations:** Put every schema/RLS change in a new timestamped file under `supabase/migrations/` (`YYYYMMDDHHMMSS_description.sql`). Keep migrations idempotent where possible.
- **Auth0 Compatibility:** Auth0 user IDs (`sub`) are text strings, not UUIDs. Always use `public.safe_auth_uid()` in SQL triggers/functions and validate UUID format on client `created_by` / `updated_by` writes.
- **Links & Security:** Always add `rel="noopener"` on external `<a target="_blank">` links.
- **UI Consistency:** Test changes in both **Light** and **Dark** themes and on mobile (`390px`). Use the shared custom dropdown component (`custom-select.css` / `custom-select.js`) instead of unstyled native selects.

## Running Checks Locally
```bash
# Syntax check all non-vendor JS + worker
node --check worker.js
find cloudflare-pages-site -type f -name '*.js' ! -path '*/vendor/*' -print0 | xargs -0 -n1 node --check
```
