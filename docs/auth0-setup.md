# Auth0 Setup for Mission Control (`/admin/`)

Mission Control uses **Auth0 via Supabase Third-Party Auth** with **strict whitelist-only access** (`public.admin_whitelist_emails`). Non-whitelisted users are blocked even if they complete Auth0 login.

---

## Step 1 — Run the SQL Migrations in Supabase
Open **Supabase Dashboard → SQL Editor → New Query → Run** in order:
- [supabase/migrations/20261221130000_admin_auth_whitelist.sql](../supabase/migrations/20261221130000_admin_auth_whitelist.sql) (whitelist & Auth0 login)
- [supabase/migrations/20261221140000_admin_rbac_permissions.sql](../supabase/migrations/20261221140000_admin_rbac_permissions.sql) (per-user RBAC checkboxes & `has_perm()`)
- [supabase/migrations/20261221170000_fix_auth0_uuid_triggers.sql](../supabase/migrations/20261221170000_fix_auth0_uuid_triggers.sql) (`safe_auth_uid()` fix for Auth0 non-UUID `sub` IDs)

Then whitelist your organizer email(s):
```sql
insert into public.admin_whitelist_emails (email, note)
values ('your-email@sru.edu.in', 'Chapter Lead')
on conflict (email) do nothing;
```

---

## Step 2 — Create an Auth0 Application
1. Sign in to [manage.auth0.com](https://manage.auth0.com) → **Applications → Create Application**.
2. Name: `GDG on Campus SRU Mission Control` · Type: **Single Page Web Applications**.
3. Open **Settings** and configure:
   - **Allowed Callback URLs:** `https://gdgsru.pages.dev/admin/`
   - **Allowed Logout URLs:** `https://gdgsru.pages.dev/admin/`
   - **Allowed Web Origins:** `https://gdgsru.pages.dev`
   - *(For local testing, add `http://localhost:8080/admin/` and `http://localhost:8080`.)*
4. Copy your **Domain** (e.g. `gdgsru.us.auth0.com`) and **Client ID**.
5. *(Recommended)* Under **Authentication → Database**, disable public **Sign Ups** so strangers cannot register.

---

## Step 3 — Add the Auth0 Post-Login Action (Injects Supabase `role` Claim)
In **Auth0 Dashboard → Actions → Library → Create Action → Build from scratch**:
- Name: `Supabase Role + Whitelist`
- Trigger: **Login / Post Login**

Paste this code (replace `ALLOWED_EMAILS` with your exact whitelisted organizer emails):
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

  // Required by Supabase Third-Party Auth so RLS treats the JWT as `authenticated`
  api.idToken.setCustomClaim('role', 'authenticated');
  api.accessToken.setCustomClaim('role', 'authenticated');
};
```
Click **Deploy**, then drag it into **Actions → Triggers → post-login → Apply**.

---

## Step 4 — Enable Auth0 in Supabase Third-Party Auth
1. Go to **Supabase Dashboard → Authentication → Sign In / Providers → Third-Party Auth** (or **Add Provider → Auth0**).
2. Enter your **Auth0 Tenant Domain** (`https://YOUR-TENANT.auth0.com/`).
3. Save. Supabase will now verify Auth0 JWTs automatically via JWKS.

---

## Step 5 — Add Your Public Auth0 Config
Edit [cloudflare-pages-site/config.js](../cloudflare-pages-site/config.js):
```js
window.AUTH0_DOMAIN = "YOUR-TENANT.auth0.com";
window.AUTH0_CLIENT_ID = "YOUR_SPA_CLIENT_ID";
window.AUTH0_AUDIENCE = ""; // leave blank to use Auth0 ID token with Supabase Third-Party Auth
```
Commit & push to `main`. Mission Control's **Continue with Auth0** button will now activate automatically (existing Supabase email/password fallback stays intact until you decide to remove it).
