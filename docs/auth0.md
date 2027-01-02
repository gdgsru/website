# Auth0 Setup for Mission Control (`/admin/`)

Mission Control authenticates organizers through **Auth0 SPA (OAuth 2.0 + PKCE)** linked to **Supabase Third-Party Auth** with whitelist-only access (`public.admin_whitelist_emails`).

## Step 1 — Confirm Prerequisite Migrations & Whitelist
Ensure the Auth0 migrations listed in [../supabase/migrations.md](../supabase/migrations.md) (`20261221130000`, `20261221140000`, `20261221170000`) are applied, then add organizer email(s) in **Supabase → SQL Editor**:

```sql
insert into public.admin_whitelist_emails (email, note)
values ('your-email@sru.edu.in', 'Chapter Lead')
on conflict (email) do nothing;
```

## Step 2 — Create an Auth0 Single Page App
1. Open [manage.auth0.com](https://manage.auth0.com) → **Applications → Create Application**.
2. Name: **`GDG on Campus SRU Mission Control`** · Type: **Single Page Web Applications**.
3. Under **Settings**, set:
   - **Allowed Callback URLs:** `https://gdgsru.pages.dev/admin/`
   - **Allowed Logout URLs:** `https://gdgsru.pages.dev/admin/`
   - **Allowed Web Origins:** `https://gdgsru.pages.dev`
   - *(For local testing, also add `http://localhost:8080/admin/` and `http://localhost:8080`.)*
4. Copy the **Domain** (e.g. `gdgsru.us.auth0.com`) and **Client ID**.
5. *(Recommended)* Under **Authentication → Database**, disable public **Sign Ups**.

## Step 3 — Add the Post-Login Action
Create a new Action (**Actions → Library → Create Action → Build from scratch**) on trigger **Login / Post Login**:

```js
exports.onExecutePostLogin = async (event, api) => {
  const ALLOWED_EMAILS = [
    'your-email@sru.edu.in',
    'gdg@sru.edu.in'
  ];

  const email = String(event.user.email || '').trim().toLowerCase();
  if (!event.user.email_verified || !ALLOWED_EMAILS.includes(email)) {
    api.access.deny('Access restricted to whitelisted GDG on Campus SRU organizers.');
    return;
  }

  // Required so Supabase Third-Party Auth treats the token role as `authenticated`
  api.idToken.setCustomClaim('role', 'authenticated');
  api.accessToken.setCustomClaim('role', 'authenticated');
};
```

Click **Deploy**, then attach it under **Actions → Triggers → post-login → Apply**.

## Step 4 — Connect Auth0 in Supabase
1. **Supabase Dashboard → Authentication → Sign In / Providers → Third-Party Auth → Add Provider → Auth0**.
2. Enter your Auth0 issuer URL (`https://YOUR-TENANT.auth0.com/`).
3. Save. Supabase validates Auth0 JWTs automatically via JWKS.

## Step 5 — Update Public Client Config
Set `window.AUTH0_DOMAIN`, `window.AUTH0_CLIENT_ID`, and keep `window.AUTH0_AUDIENCE = ""` in `cloudflare-pages-site/config.js` (see [deployment.md](deployment.md#5-frontend-public-config-cloudflare-pages-siteconfigjs)), then push to `main`.
