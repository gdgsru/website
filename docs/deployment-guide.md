# GDG on Campus SR University — Production Deployment Guide

This guide covers everything required to deploy the static website, configure Auth0, and set up Supabase from scratch.

---

## Architecture Summary
- **Frontend:** Zero-build HTML5, CSS3, and ES6+ JavaScript under `cloudflare-pages-site/`.
- **Backend:** Supabase (PostgreSQL 17, RLS, Views, RPCs, Edge Functions, Storage, Realtime).
- **Admin Auth:** Auth0 Third-Party Auth (OAuth 2.0 + PKCE) with whitelist-only RBAC + fallback email sign-in.
- **Hosting:** Cloudflare Pages (`cloudflare-pages-site/`), plus optional Cloudflare Worker (`worker.js` / `wrangler.toml`) for dynamic SVG OG cards.

---

## Step 1: Database Setup & Schema Truth

> **Before changing the database:** read [`supabase/MIGRATIONS.md`](../supabase/MIGRATIONS.md) and inspect [`supabase/live-schema-reference.sql`](../supabase/live-schema-reference.sql). Because Oct 9–20 migrations were squashed into `full-setup.sql` and Oct 23–Dec 28 migrations were applied via SQL Editor, **do not run `supabase db push` blind**.

1. Open your project in the [Supabase Dashboard](https://supabase.com/dashboard).
2. Go to **SQL Editor** → **New query**.
3. On a **brand-new** project only, paste and run [`supabase/full-setup.sql`](../supabase/full-setup.sql).
   - **Never re-run `full-setup.sql` on an existing production database** (it throws `42P16` if newer columns exist on live views).
4. Apply all newer migrations in [`supabase/migrations/`](../supabase/migrations/) in chronological filename order — currently **39 migrations**, latest key additions include:
   - `20261215120000_event_registrations.sql` — Event registration form, QR passes & seat counts
   - `20261221120000_phase2_features.sql` — Projects showcase, event outcomes & resource freshness columns
   - `20261221130000_admin_auth_whitelist.sql` — `admin_whitelist_emails` & Auth0-compatible verification
   - `20261221140000_admin_rbac_permissions.sql` — Per-section RBAC (`is_owner`, `permissions`, `has_perm()`)
   - `20261221160000_public_settings_and_wheel_rls.sql` — Allowlisted `public_site_settings`, wheel RPC & resource freshness view
   - `20261221170000_fix_auth0_uuid_triggers.sql` — `safe_auth_uid()` helper for Auth0 non-UUID `sub` triggers
   - `20261222120000_public_settings_home_blog_series.sql` — Exposes `home_blog_series` on `public_site_settings`
   - `20261222140000_fix_register_for_event_pii_leak.sql` — Blocks anonymous PII & ticket-code leak on duplicate email in `register_for_event`
   - `20261222150000_lock_down_member_stats_and_credentials.sql` — Removes attendance history, `credential_id`, and hidden-handle oracle from `get_member_stats`

---

## Step 2: Auth0 & Mission Control Access Setup

Follow the full walkthrough in [`docs/auth0-setup.md`](auth0-setup.md):
1. Whitelist organizer/team emails in `public.admin_whitelist_emails`.
2. Create an Auth0 **Single Page Web Application** with callback/logout URLs set to `https://gdgsru.pages.dev/admin/`.
3. Add the **Post-Login Action** that enforces the email whitelist and sets the `role: 'authenticated'` claim.
4. Connect Auth0 under **Supabase → Authentication → Sign In / Providers → Third-Party Auth**.
5. Disable public sign-ups in Auth0 Database connections and Supabase Email Auth.
6. Set `window.AUTH0_DOMAIN` and `window.AUTH0_CLIENT_ID` in `cloudflare-pages-site/config.js`.

---

## Step 3: Automated Data Retention (`purge-expired-certificate-data`)

1. Set a strong secret in **Supabase → Edge Functions → Secrets**: `CRON_SECRET`.
2. Deploy `purge-expired-certificate-data` (already live at v2 — `POST`-only with constant-time `x-cron-secret` header).
3. Schedule a daily `POST` (e.g., via `pg_cron` + `pg_net` or external scheduler) passing `x-cron-secret: <CRON_SECRET>`.

---

## Step 4: Storage Buckets (Managed by Migrations)

Six buckets are configured via migrations:
- **Public:** `site-assets` (5 MB), `event-banners` (2 MB), `resource-files` (50 MB)
- **Private:** `certificate-logos` (1 MB, `has_perm('certificates')`), `brand-portal-assets` (50 MB, `brand_portal` / `brand_portal_manage`), `id-card-assets` (15 MB, `id_studio`)

---

## Step 5: Supabase Edge Functions

```bash
supabase secrets set ALLOWED_ORIGIN="https://gdgsru.pages.dev" CRON_SECRET="<strong-random-secret>"
supabase functions deploy claim-certificate --no-verify-jwt   # live at v15 (includes H-18 signed URLs)
supabase functions deploy fetch-blog-metadata --no-verify-jwt   # live at v7; verifies Auth0/Supabase JWT via has_perm('blog')
supabase functions deploy purge-expired-certificate-data --no-verify-jwt
```

---

## Step 6: Frontend Configuration (`cloudflare-pages-site/config.js`)

```javascript
window.SUPABASE_URL = "https://<YOUR-PROJECT-REF>.supabase.co";
window.SUPABASE_ANON_KEY = "<YOUR-SUPABASE-ANON-PUBLIC-KEY>";
window.AUTH0_DOMAIN = "<YOUR-TENANT>.auth0.com";
window.AUTH0_CLIENT_ID = "<YOUR-SPA-CLIENT-ID>";
window.AUTH0_AUDIENCE = ""; // leave blank for Supabase Third-Party Auth ID tokens
```
> **Security Notice:** Only public client values belong in `config.js`. Never expose `service_role` keys or Auth0 client secrets.

---

## Step 7: Deploy to Cloudflare Pages

1. **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect Git repo**.
2. **Build command:** *(empty)*
3. **Output directory:** `cloudflare-pages-site`
4. Cloudflare automatically applies `_headers` and `_redirects`.

*(Optional: `wrangler.toml` + `worker.js` deploy dynamic OG SVG endpoints `/api/og/*`.)*

---

## Post-Launch Verification Checklist

- [ ] `/` — Homepage loads with intro, next session, synced hybrid Blog Series cards, and tracks.
- [ ] `/events/` & `/events/register/` — Calendar/list view, registration form, and QR boarding pass work.
- [ ] `/projects/` — Spotlight project cards render with 1-row filter bar.
- [ ] `/resources/` — Free Resources & GDG on Campus SRU Library tabs render Spotlight cards with freshness pills.
- [ ] `/team/` — Leadership displays 3 balanced cards per row.
- [ ] `/blog/` — Hybrid Blog Series cards match Home page selections.
- [ ] `/certificates/` & `/verify/` — Claim and verify flows work cleanly.
- [ ] `/admin/` — Auth0 login succeeds, Page/Nav/Menu visibility toggles apply live, and Blog → Series Home selector updates `/`.
