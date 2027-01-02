# Deployment Runbook

Step-by-step instructions to deploy **GDG on Campus SR University** from scratch or update an existing environment. For system diagrams see [architecture.md](architecture.md); for Auth0 wiring see [auth0.md](auth0.md).

## 1. Supabase Database
> **Read [../supabase/migrations.md](../supabase/migrations.md) first.** Do **not** run `supabase db push` blindly or execute `supabase/full-setup.sql` on an existing database.

- **Brand-new project only:** Open **Supabase Dashboard → SQL Editor → New query**, run `supabase/full-setup.sql`, then apply all 39 files in `supabase/migrations/` in chronological filename order.
- **Existing project:** Apply only new migrations written since your last sync, then run Supabase Advisors (security & performance).

## 2. Storage Buckets (Provisioned by Migrations)
Confirm these 6 buckets exist after migration:
- **Public:** `site-assets` (5 MB), `event-banners` (2 MB), `resource-files` (50 MB)
- **Private:** `certificate-logos` (1 MB), `brand-portal-assets` (50 MB), `id-card-assets` (15 MB)

## 3. Auth0 & Mission Control Access
Complete the 5-step setup in [auth0.md](auth0.md) (whitelist emails, Auth0 SPA app, Post-Login Action, Supabase Third-Party Auth connection, and disabling public sign-ups).

## 4. Edge Functions & Secrets
Set runtime secrets and deploy all 3 Edge Functions with `--no-verify-jwt`:

```bash
supabase secrets set \
  ALLOWED_ORIGIN="https://gdgsru.pages.dev" \
  CRON_SECRET="<strong-random-secret>"

supabase functions deploy claim-certificate --no-verify-jwt
supabase functions deploy fetch-blog-metadata --no-verify-jwt
supabase functions deploy purge-expired-certificate-data --no-verify-jwt
```

Live-snapshot versions at the time of writing (verify in the Supabase dashboard): `claim-certificate` **v15**, `fetch-blog-metadata` **v7**, `purge-expired-certificate-data` **v2**.

To generate a 32-byte hex `CRON_SECRET`:
- **macOS / Linux:** `openssl rand -hex 32`
- **Windows PowerShell 5.1:**
  ```powershell
  $b = New-Object byte[] 32
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b)
  ($b | ForEach-Object { $_.ToString('x2') }) -join ''
  ```

Schedule a daily `POST` to `purge-expired-certificate-data` with header `x-cron-secret: <CRON_SECRET>` (for example via `pg_cron` + `pg_net` or an external cron service).

## 5. Frontend Public Config (`cloudflare-pages-site/config.js`)
Set only **public** browser values (never `service_role` keys or Auth0 client secrets):

```js
window.SUPABASE_URL = "https://<PROJECT-REF>.supabase.co";
window.SUPABASE_ANON_KEY = "<PUBLISHABLE-ANON-KEY>";
window.AUTH0_DOMAIN = "<TENANT>.auth0.com";
window.AUTH0_CLIENT_ID = "<SPA-CLIENT-ID>";
window.AUTH0_AUDIENCE = ""; // leave blank for Supabase Third-Party Auth ID tokens
```

## 6. Cloudflare Pages (and Optional Worker)
1. **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect Git repo**.
2. **Build command:** *(leave empty — zero-build static site)*
3. **Output directory:** `cloudflare-pages-site`
4. Cloudflare automatically applies `_headers` and `_redirects`.
5. *(Optional)* Deploy `worker.js` using `wrangler.toml` (`npx wrangler deploy`) to enable `/api/og/profile`, `/api/og/cert`, and scraper meta-tag injection.

## 7. Post-Deploy Smoke Checklist
- [ ] `/` loads hero, next event, synced 3D Blog Series books, and 4 track cards.
- [ ] `/events/` and `/events/register/` switch list/calendar views and generate a `1280×520` QR boarding pass.
- [ ] `/team/` renders Leadership and department fluted-glass portrait cards cleanly (desktop & `390px` mobile).
- [ ] `/blog/` series match the featured selection on `/`, and `/post.html` renders Markdown posts.
- [ ] `/resources/` and `/projects/` display Spotlight cards and filters without console errors.
- [ ] `/certificates/` and `/verify/` claim/preview/verify flows succeed.
- [ ] `/admin/` completes Auth0 login, updates a live setting, and reflects it on `/` without redeploy.
- [ ] Light and Dark themes render legibly on public pages and inside `/admin/`.
