# Architecture & Core Workflows

System overview for the **GDG on Campus SR University** platform. For feature-by-feature walkthroughs see [features.md](features.md); for setup/deployment steps see [deployment.md](deployment.md).

## High-Level System Diagram

```mermaid
flowchart LR
  Visitor["Students & Public Visitors"]
  Staff["Organizers & Core Team"]
  CDN["Cloudflare Pages\n(Static Site, _headers, _redirects)"]
  Worker["Cloudflare Worker\n(worker.js · /api/og/*)"]
  SW["Service Worker\n(gdg-sru-v176 · 56 shells)"]
  Auth0["Auth0 SPA\n(OAuth 2.0 + PKCE)"]
  Supa["Supabase\n(Postgres 17 · RLS · Realtime)"]
  Storage["Supabase Storage\n(6 buckets)"]
  Edge["Edge Functions\n(3 ACTIVE)"]

  Visitor --> CDN
  Visitor -.->|Scrapers / OG previews| Worker
  Visitor <--> SW
  Staff --> CDN
  Staff --> Auth0
  Auth0 -->|JWT with role=authenticated| Supa
  CDN -->|Publishable anon key| Supa
  CDN --> Edge
  Edge --> Supa
  Edge --> Storage
  Supa --> Storage
```

## Edge & Routing Layer

### Clean URLs (`cloudflare-pages-site/_redirects`)
- Canonical trailing-slash redirects (`301`) for public sections (`/events`, `/team`, `/blog`, `/join`, `/certificates`, `/verify`, `/leaderboard`, `/resources`, `/projects`, `/privacy`, `/members`, `/member-badge`, `/admin`).
- Friendly aliases: `/contact` → `/join/`, `/perks` → `/resources/`, `/showcase` → `/projects/`, `/profiles` & `/directory` → `/members/`, `/mission-control` & `/portal` → `/admin/`, `/about` → `/#about-the-chapter`.
- Dynamic `200` rewrites:
  - `/u/:handle` → `/profile.html?u=:handle`
  - `/events/register/:slug` → `/events/register/?slug=:slug`
  - `/events/:slug` → `/event?slug=:slug`
  - `/verify/:code` → `/verify/?code=:code`
  - `/blog/series/:slug` and `/blog/:slug` → `/blog/?series=:slug`
  - `/blog/read/:slug` → `/post?slug=:slug`

### Security & Caching Headers (`cloudflare-pages-site/_headers`)
- Baseline `/*` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `HSTS` (`max-age=31536000`), and a site-wide `Content-Security-Policy` that currently allows `script-src 'self' 'unsafe-inline'`.
- **CSP override behavior:** Cloudflare Pages applies `! Content-Security-Policy` (and `! X-Frame-Options`) to **remove and replace** the inherited `/*` header rather than stacking on top of it:
  - `/certificates/*` and `/verify/*` replace CSP to allow `frame-src 'self' blob: data:` for sandboxed certificate rendering (still retains `'unsafe-inline'`).
  - `/admin/*`, `/brand-portal/*`, `/studio/*`, and `/id-portal/*` add `no-store`, `X-Robots-Tag: noindex, nofollow`, and replace CSP to allow `https://*.auth0.com` (`brand-portal`, `studio`, and `id-portal` also set `SAMEORIGIN` / `frame-ancestors 'self'`; replacements still retain `'unsafe-inline'`).
  - `/team-card-preview.html` is the only route whose replacement CSP drops `'unsafe-inline'` completely (`script-src 'self'`, `connect-src 'none'`).
- **Cache policy:** HTML routes, `/config.js`, `/sw.js`, `/u/*`, and `/data/*` revalidate (`no-cache`); `/assets/css/*` and `/assets/fonts/*` are `immutable` (`max-age=31536000`) and busted via `?v=`; `/assets/js/*`, `/assets/admin/*`, `/assets/shared/*`, and `/assets/data/*` revalidate on every check.

### Dynamic OG & Bot Worker (`worker.js`)
- Generates crisp `1200×630` SVG Open Graph images at `/api/og/profile` and `/api/og/cert`.
- Injects server-side OG meta tags for link scrapers (LinkedIn, WhatsApp, X, Discord).
- Falls back to Cloudflare Pages `ASSETS` binding for static requests.

## Frontend CSS & Asset Layering

The site stays zero-build using layered CSS under `cloudflare-pages-site/assets/css/`:
- **Global chrome & tokens:** `site-nav.css`, `site-base.css`, `site-shared-pages.css` (`97,102 B` / `97.1 KB`), `custom-select.css`, `student-ux.css`, `blog-reader.css`.
- **Per-page stylesheets (12 files):** `page-blogs.css`, `page-certificates.css`, `page-events.css`, `page-home.css`, `page-join.css`, `page-leaderboard.css`, `page-members.css`, `page-privacy.css`, `page-projects.css`, `page-resources.css`, `page-team.css`, `page-verify.css`.
- **Client configuration:** `cloudflare-pages-site/config.js` defines public Supabase/Auth0 values and fallback `GDG_SITE_DEFAULTS`, overridden live at runtime by `config-loader.js` reading `public.public_site_settings`.
- **Transitions & theme:** `page-transitions.js` handles smooth cross-page navigation; Light/Dark theme persists in `localStorage` (`gdg-theme` on public site, `mc_admin_theme` inside Mission Control).

## Offline Resilience (`cloudflare-pages-site/sw.js`)

- Active cache: **`gdg-sru-v176`** with **`56`** precached `CORE_SHELLS` (public HTML entry points, logo/manifest, fonts, shared + page CSS, public JS, default certificate template, and vendored `supabase.js`).
- Individual precache failures log a warning instead of breaking installation.
- Old caches are pruned automatically on `activate`.
- Private portals (`/admin/`, `/studio/`, `/brand-portal/`, `/id-portal/`) are strictly excluded from precaching (verified by CI).

## Core Sequence Flows

### 1. Event → Boarding Pass → Check-In → Certificate → Verify

```mermaid
sequenceDiagram
  actor S as Student
  actor O as Organizer
  participant Web as Public Site
  participant DB as Supabase DB
  participant Fn as claim-certificate

  S->>Web: Submit /events/register/
  Web->>DB: Register attendee (returns ticket code)
  Web-->>S: Render 1280×520 QR boarding pass
  O->>DB: Verify attendance / import roster
  S->>Web: Claim at /certificates/
  Web->>Fn: POST claim request
  Fn->>DB: Check attendance & generate deterministic credential ID
  Fn-->>Web: Return signed asset URLs + cert payload
  Web-->>S: Render sandboxed certificate (PNG/PDF)
  S->>Web: Share /verify/{code}
  Web->>DB: Public verification lookup
  DB-->>Web: Verified issuer, event & attendee status
```

### 2. Organizer Login (Auth0 PKCE + Supabase Third-Party Auth)

```mermaid
sequenceDiagram
  actor O as Organizer
  participant MC as /admin/ (SPA)
  participant A0 as Auth0
  participant DB as Supabase

  O->>MC: Click "Continue with Auth0"
  MC->>A0: OAuth 2.0 + PKCE redirect
  A0->>A0: Post-Login Action verifies email & adds role=authenticated
  A0-->>MC: Return signed ID token
  MC->>DB: Send requests with Auth0 JWT
  DB->>DB: Verify JWT via JWKS & check RLS / whitelist
  DB-->>MC: Authorized data only
```

### 3. Live Audience Prize Wheel (`/wheel/`)

```mermaid
sequenceDiagram
  actor A as Audience Screen (/wheel/)
  actor O as Organizer (/admin/)
  participant DB as Supabase + Realtime

  A->>DB: Subscribe to easter_egg_wheel_state
  O->>DB: Start spin
  DB-->>A: Broadcast spinning state
  O->>DB: Stop spin (server selects winner + prize atomically)
  DB-->>A: Broadcast winning number & prize
  A->>A: Ease-out 6 full turns (4200ms) & reveal result
```
