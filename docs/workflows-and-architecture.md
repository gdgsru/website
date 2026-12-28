# Connected Workflows & System Architecture — GDG on Campus · SR University

This document maps **how every feature connects** across the frontend, **Mission Control (`/admin/`)**, Cloudflare Edge Worker, and Supabase backend.

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    Visitor["Public Visitors / Students"] -->|"HTTPS"| Edge["Cloudflare Worker (worker.js) + Pages"]
    Bot["Social Crawlers (WhatsApp, LinkedIn, X, Discord)"] -->|"GET /verify, /u/*"| Edge
    Admin["Chapter Organizers"] -->|"HTTPS + Auth JWT"| MC["Mission Control (/admin/)"]

    subgraph Cloudflare["Cloudflare Edge & Static Host"]
        Edge -->|"/api/og/profile, /api/og/cert"| OG["Dynamic SVG OG Generator"]
        Edge -->|"Bot Meta Injection"| HTML["Static HTML + _redirects + _headers"]
        Edge -->|"Assets"| App["Shared Client Engines (config-loader, GDG16, GDGCert, GDGQR, sw.js)"]
    end

    subgraph Supabase["Supabase Cloud (isfhqbytrbilceqddnll)"]
        Auth["Auth + admin_users Allowlist"]
        DB[("PostgreSQL + RLS + Views + RPCs")]
        RT["Realtime WebSockets"]
        Store["Storage Buckets (3 public, 3 private RBAC-gated)"]
        Fn["Edge Functions (claim-certificate v11, fetch-blog-metadata v5, purge-expired-certificate-data v1)"]
    end

    App -->|"Public SELECT (anon key)"| DB
    App -->|"Public RPCs"| DB
    App -->|"functions.invoke('claim-certificate')"| Fn
    App -->|"WS channel: easter-egg-wheel"| RT
    MC -->|"JWT Auth"| Auth
    MC -->|"Admin CRUD + RPCs"| DB
    MC -->|"Image / Logo / Crop Uploads"| Store
    MC -->|"functions.invoke('fetch-blog-metadata')"| Fn
    MC -->|"WS channel: mc-easter-wheel"| RT
    Fn -->|"Service Role / SQL RPCs"| DB
    Fn -->|"Cleanup Removes Files"| Store
```

---

## 2. Master Connection Matrix

| Feature / Source | Connects To | Mechanism |
|---|---|---|
| **Events Studio** (`mc-content.js`) | Homepage, `/events/`, `/event.html`, `/events/register/` | `events` → `public_event_list` view + `pinned_next_session` + `registration_enabled` + `custom_questions` |
| **Event Registration** (`event-register.js`) | Seat bar, Digital Boarding Pass, Registrations Admin | `register_for_event` RPC + `get_event_registration_counts` RPC + `qr-svg.js` + `1280×520` Canvas PNG + `localStorage` |
| **Event Registrations Admin** (`mc-registrations.js`) | Attendance & Certificates | `admin_check_in_registration` RPC + `sync_registrations_to_attendance` RPC + CSV export |
| **Auth0 + RBAC** (`mc-auth0.js`, `mc-access.js`) | Mission Control (`/admin/`) | Auth0 PKCE OIDC + `role: 'authenticated'` claim + `admin_whitelist_emails` + `has_perm()` / `is_owner()` + `public.safe_auth_uid()` |
| **Page/Nav/Menu Visibility** (`mc-settings.js`) | All public pages, `#hd`, `#mo` | `site_settings.page_visibility` → `public_site_settings` → `page-visibility-guard.js` & `config-loader.js` |
| **Blog Series Home Sync** (`mc-content.js`) | Homepage `#home-blogs` & `/blog/` | `site_settings.home_blog_series` → `public_site_settings` → `renderSeriesCard()` (`.bs-spot` hybrid cards) |
| **Project Showcase** (`projects.js`) | `/projects/` & Event Outcomes | `public_projects` → `GDG16.perk()` Spotlight cards |
| **Shared CSS Shell** (`site-base.css`) | All 17 public pages + MC Studio | Precached by `sw.js` (`gdg-sru-v133`, 55 shells / `2.74 MB`; excludes `/admin/`, `/studio/`, `/brand-portal/`, `/id-portal/`, `/api/`) |
| **Creative Portals** (`gdg-auth-core.js`) | `/studio/`, `/brand-portal/`, `/id-portal/` | Unified `GDGAuthCore` gate + `site_settings.studio_tools` + private `brand-portal-assets` / `id-card-assets` buckets + `public.id_cards` |
| **Attendance & Live QR Scanner** (`certificates-admin.js`) | Certificates Claim Portal & Email Dispatch | `import_attendance_roster` RPC + `attendance_records` + Mail-Merge CSV / BCC list |
| **Certificate Studio** (`certificates-admin.js`) | `/certificates/`, Storage | `event_certificates`, `event_partners`, `certificate_global_settings`, `certificate-logos` bucket, `GDGCert` engine |
| **Certificate Claim** (`config-loader.js` + `cert-engine.js`) | `/verify/`, Retention Purge | `claim-certificate` Edge Function (fallback `claim_certificate` RPC) → `credential_receipts` + `claim_attempts` |
| **Certificate Verification** (`/verify/`) | Social Previews (`worker.js`) | `verify_certificate(p_code)` RPC + `/api/og/cert` SVG card + bot meta injection |
| **Certificate Auto-Purge** (`purge-expired-certificate-data`) | Attendance DB + Storage | `POST`-only with constant-time `x-cron-secret` (live at **v1**; configure `CRON_SECRET` secret before scheduling) |
| **Blog Posts Studio** (`mc-content.js`) | `/blog/`, Blog Series | `fetch-blog-metadata` Edge Function → `blog_entries` / `blog_series` → `GDG16` cards |
| **Team Manager** (`mc-team.js`) | `/team/`, Live Card Preview | `team-card-preview.html` iframe (`postMessage`) + WebP cropper upload → Storage → `team_members` |
| **Easter Egg Hunt Console** (`mc-easter.js`) | `/wheel/` Live Prize Wheel | `easter_egg_wheel_state` + `easter_egg_wheel_stop` / `redraw` / `reset` RPCs + Supabase Realtime channels |
| **Leaderboard Manager** (`mc-settings.js`) | `/leaderboard/`, Member Profiles | `record_community_activity` RPC (hashes email) → `community_points` → `public_main_leaderboard` view |
| **Member Profiles Studio** (`mc-profiles.js`) | Leaderboard Points, Staged `/u/:handle`, `/api/og/profile` | `admin_member_overview` / `admin_update_member_profile` / `admin_set_member_hidden` / `admin_delete_member_profile` / `record_community_activity` / `get_member_stats` RPCs + `site_settings` (`member_profile_overrides`) |
| **Member Badges Admin** (`mc-settings.js`) | `/member-badge/` | Active passcode config → unlocks digital badge export |
| **Site Settings** (`mc-settings.js`) | Every public page (`config-loader.js`) | `site_settings` → `public_site_settings` view (`announcement_bar` w/ versioned `announcement_id`, `social_links`, `contact_email`, `homepage_copy`) |
| **Overview & Audit Log** (`mc-overview.js`, `mc-settings.js`) | All admin modules | Reads live counts across Events/Team/Blog/Resources/Certs/Easter Eggs + logs `create`/`update`/`delete`/`check_in`/`sync_*`/`reorder` |
| **Command Palette** (`command-palette.js`) | All routes, Easter eggs, Member Pass Studio, Admin | Calls `window.gdg.confetti()`, `window.gdg.matrix()`, `window.openMemberPassStudio()`, and route navigation |
| **Cache Busting & PWA** (`cache-bust.js`, `sw.js`, `pwa.js`) | All HTML entry points & offline browsing | Syncs `?v=` query strings, updates `CACHE_NAME` in `sw.js`, verified by `.github/workflows/ci.yml` |

---

## 3. Core Connected Workflows

### Workflow A — Full Event Lifecycle (Create → Register → Check-In → Certify → Verify → Purge)

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Organizer (Mission Control)
    actor Student as Attendee
    participant Web as Public Site (/events/register/, /certificates/, /verify/)
    participant DB as Supabase Postgres + Storage
    participant Fn as Edge Functions + Worker

    Admin->>DB: Create/publish Event in Events Studio (capacity, custom_questions, pinned_next_session)
    Student->>Web: Browse /events/ or /event.html?slug=... (reads public_event_list)
    Student->>Web: Open /events/register/ → custom event picker popover
    Student->>DB: rpc('register_for_event') (checks capacity & duplicates)
    DB-->>Student: Ticket code + live seat count updated
    Web-->>Student: Render 2-part boarding pass (qr-svg.js + barcode + Calendar + 1280×520 PNG)

    Note over Admin,Student: Event Day — Door Check-In
    Admin->>DB: Scan QR (Live QR Scanner) OR click Check In (rpc('admin_check_in_registration'))

    Note over Admin,DB: Post-Event — Certificates & Verification
    Admin->>DB: Click "Sync to Attendance" (rpc('sync_registrations_to_attendance'))
    Admin->>DB: Design certificate (contenteditable) + upload logos to certificate-logos bucket
    Admin->>DB: Enable claims (event_certificates.claims_enabled = true)
    Admin-->>Student: Optional: export Mail-Merge CSV / BCC list via Email Links dispatcher
    Student->>Fn: Submit name/roll/email on /certificates/ (invoke 'claim-certificate')
    Fn->>DB: Verify attendance + log claim_attempts + create credential_receipts
    DB-->>Web: Return template + receipt code
    Web-->>Student: GDGCert renders PDF / PNG / Clipboard image
    Student->>Web: Share /verify/?code=... (Worker injects /api/og/cert card for crawlers)
    Web->>DB: rpc('verify_certificate') → authentic status
    Fn->>DB: Later: 'purge-expired-certificate-data' removes expired rows & storage logos
```

---

### Workflow B — Live-Event Easter Egg Hunt & Realtime Prize Wheel

```mermaid
flowchart LR
    Hunt["Public /easter-eggs/ (12 Live Triggers)"] -->|"Points earned offline/on-stage"| Console["Mission Control · Easter Egg Console (mc-easter.js)"]
    Console -->|"Assign wheel # (1–999)"| DB[("easter_egg_participants & prizes")]
    Console -->|"Start / Stop / Redraw / Reset RPCs"| State[("easter_egg_wheel_state")]
    State -->|"Supabase Realtime WS (mc-easter-wheel)"| Console
    State -->|"Supabase Realtime WS (easter-egg-wheel)"| Wheel["Public /wheel/ Live Number Reel"]
```

- **Shared data:** `easter_egg_settings` (rules text + countdown timer), `easter_egg_prizes` (ordered pool + winner tracking), `easter_egg_participants` (scores + wheel numbers), `easter_egg_wheel_numbers` (view of eligible entrants).
- **Server-side fairness:** Random winner selection happens strictly inside PostgreSQL (`easter_egg_wheel_stop()`); redraw releases the winner (`easter_egg_wheel_redraw()`).

---

### Workflow C — Blog Publishing & Metadata Auto-Fetch

```mermaid
flowchart LR
    Series["Blog Series (mc-content.js)"] -->|"series_id FK + tone"| Post["Blog Post Studio"]
    URL["Paste Article URL"] -->|"sb.functions.invoke()"| Fn["fetch-blog-metadata Edge Function"]
    Fn -->|"Validated title, author, image, desc"| Post
    Post -->|"Live render"| Preview["GDG16 Exact Attendee Card Preview"]
    Post -->|"Save"| DB[("blog_series / blog_entries")]
    DB --> BlogPage["Public /blog/ & /blog/series/:slug"]
```

- **Safety built in:** `fetch-blog-metadata` enforces byte limits, HTTPS-only URLs, permitted host checks, and safe HTML entity decoding (`&amp;` decoded last).

---

### Workflow D — Community Points, Leaderboard & Member Profiles

```mermaid
flowchart LR
    LBAdmin["Mission Control · Leaderboard (mc-settings.js)"] -->|"Award points"| RPC["rpc('record_community_activity')"]
    ProfAdmin["Mission Control · Member Profiles (mc-profiles.js)"] -->|"Award points / edit profile"| RPC
    RPC -->|"Hashes email"| Points[("community_points + point_rules")]
    Points --> View["public_main_leaderboard view"]
    View --> LB["Public /leaderboard/ (3D Podium, Me-bar, Share Card)"]
    Points --> Stats["rpc('get_member_stats')"]
    ProfAdmin -->|"Overrides & visibility"| Settings[("site_settings / member_profiles")]
    Stats & Settings --> Profile["Staged /u/:handle & /profile (redirected until launch)"]
    Profile -->|"Bot crawler"| OG["worker.js → /api/og/profile SVG Card"]
```

---

### Workflow E — Authentic Live Previews (Admin ↔ Public Component Reuse)

There are **two** live preview bridges so organizers see exactly what students see:
1. **In-page `GDG16` preview (`mc-content.js`):** Events, Blog Series, Blog Posts, and Resources share the exact same `card-system.js` (`GDG16`) renderer and public stylesheets (`page-events.css`, `page-blogs.css`, `page-resources.css`).
2. **Iframe `postMessage` preview (`mc-team.js`):** Team Member editor embeds `/team-card-preview.html` (permitted by `X-Frame-Options: SAMEORIGIN` and `frame-src 'self'` in `_headers`). The iframe sends `card-preview-ready` and `card-preview-height`, and `mc-team.js` streams live edits into it after cropping photos to WebP in-browser.

---

### Workflow F — Global Site Chrome, Settings & Announcement Versioning

```mermaid
flowchart LR
    Settings["Mission Control · Settings (mc-settings.js)"] -->|"Upsert JSON"| DB[("site_settings")]
    DB --> View["public_site_settings (security_invoker = true)"]
    View --> Loader["config-loader.js (60s TTL cache)"]
    Loader --> Bar["Announcement Bar (auto-bumped announcement_id overrides dismiss)"]
    Loader --> Socials["/join/ Social Grid & Footer Links"]
    Loader --> Email["Primary & Secondary Contact Emails"]
    Loader --> Copy["Homepage Hero & About Chapter Copy"]
    Settings -->|"Export snapshot"| Backup["gdg-sru-backup-YYYY-MM-DD.json"]
```

---

### Workflow G — Build, Cache-Busting, PWA & Deployment Pipeline

```mermaid
flowchart LR
    Edit["Code / Asset Changes"] --> Bust["node scripts/cache-bust.js <ver>"]
    Bust --> HTML["Updates ?v= across HTML files"]
    Bust --> SW["Bumps CACHE_NAME in sw.js"]
    HTML & SW --> CI[".github/workflows/ci.yml (syntax, links, security attrs, version sync)"]
    CI --> Push["git push origin main"]
    Push --> CF["Cloudflare Pages Deploy + _headers / _redirects + worker.js"]
    CF --> PWA["Browser Service Worker + pwa.js Offline/Online Toast"]
```

---

## 4. Security & Data-Isolation Boundaries

- **Admin Auth Boundary:** Every write RPC and admin table mutation checks exact `public.has_perm('<section>')` (fail-closed) or `public.is_owner()`, using `public.safe_auth_uid()` for Auth0 compatibility. The Mission Control UI is never a security boundary.
- **Certificate RPC Lineage:** Live `claim_certificate`, `list_certificate_events`, and `verify_certificate` run the `20261024100000` attendance-based deterministic ID definitions (not the earlier `20261023130000` `event_certificates`/`credential_receipts` variant).
- **Public View Boundary:** Anonymous visitors read only whitelisted `security_invoker = true` views (`public_event_list`, `public_site_settings`, `public_main_leaderboard`, `easter_egg_wheel_numbers`) or constrained `SECURITY DEFINER` RPCs (`register_for_event`, `verify_certificate`, `get_event_registration_counts`, `get_member_stats`).
- **CSP & Framing Boundary (`_headers`):** Default `frame-src 'none'` and `X-Frame-Options: DENY` globally; relaxed strictly to `frame-src 'self' blob: data:` on `/certificates/`, `/verify/`, `/admin/`, and `/mission-control.html` for certificate preview iframes and `/team-card-preview.html` (`SAMEORIGIN`).
- **PII Protection:** Student emails on the leaderboard are hashed; attendance records are private to admins and purged post-event by retention logic; `config.js` holds only the public Supabase anon key.
- **Known Pending / Unwired Links:**
  - `send-certificate-emails` Edge Function is referenced by `certificates-admin.js` but not yet in the repo — cleanly falls back to **Copy BCC Email List** and **Export Mail-Merge CSV**.
  - `purge-expired-certificate-data` is live at **v1** (`verify_jwt: false`, `POST` + constant-time `x-cron-secret`); set `CRON_SECRET` in Supabase Edge Function Secrets before scheduling.
  - `/admin/` signatory/logo uploads currently stay in `site-assets` (`H-18`) until `claim-certificate` signs private `certificate-logos` URLs.
