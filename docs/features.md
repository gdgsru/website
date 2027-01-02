# Complete Feature Inventory — GDG on Campus · SR University

Full list of features across the public website, interactive systems, **Mission Control (`/admin/`)**, edge worker, Supabase backend, security/PWA infrastructure, and automation tooling.

*(Source of truth: [cloudflare-pages-site/](../cloudflare-pages-site/), [supabase/](../supabase/), [worker.js](../worker.js), and [scripts/](../scripts/).)*

> **Latest Platform Additions (Dec 2026):**
> - **Mission Control 3-Column Editorial Console (`/admin/`):** Light/Dark workstation with lazy-loaded preview CSS, Auth0 Third-Party Auth (PKCE + whitelist + per-section RBAC via `has_perm()`/`is_owner()` + `safe_auth_uid()` triggers), and simplified login for organizers & team members.
> - **3-Toggle Public Visibility Manager (`#/pages`):** Independent **Public**, **Nav Bar**, and **Menu** toggles per page (`site_settings.page_visibility`), live nav/drawer syncing, and `<meta name="robots" content="noindex,nofollow">` on hidden pages.
> - **Merged Blog Manager + Home Series Selector (`#/blog` & `#/blog-series`):** Single sidebar **Blog** tab with **Posts | Series** subtabs, live counts, and **`+ Show on Home` / `✓ On Home`** toggles synced to `site_settings.home_blog_series`.
> - **Unified Design & Card Systems:** `1280px` fluid grid with full-bleed `.page-intro` bands, flat editorial buttons/chips, site-wide `custom-select` dropdowns, **Spotlight cards (`GDG16.perk`)** on `/resources/`, `/projects/`, and Event Outcomes, **3D clothbound blog books** on `/`, **fluted-glass portrait pass cards** on `/team/`, and shared `site-base.css` + `site-shared-pages.css` (precached by `sw.js` `gdg-sru-v176`, `56` core shells / `~2.37 MB`).
> - **Private Design Studio & Creative Portals:** Unified `GDGAuthCore`-gated `/studio/`, `/brand-portal/` (9 tools, private `brand-portal-assets` bucket), and `/id-portal/` (CR80 ID cards backed by `public.id_cards` + `id-card-assets` with locked permanent branding).
> - **Native Markdown Blog Reader:** `/post.html?slug=...` (`/blog/read/:slug`).
> - **Restored Member Profiles (`/members/` & `/u/:handle`):** Controlled live via Page Visibility.

---

## 1. Public Pages & Core Content

- **Homepage (`/`)**
  - Startup intro animation (plays once per fresh visit via `intro.js`)
  - Rotating hero tagline (`hero-tagline.js`)
  - Aurora ambient visual layer (`aurora.js`)
  - Editable hero introduction copy & chapter introduction text (via Mission Control Settings)
  - Chapter highlights, tracks showcase, and theme carousel (`theme-carousel.js`)
  - 3D pointer-tilt campus card (`campus-tilt.js`)
  - Pinned upcoming "Next Session" spotlight card
- **Global Announcement Bar** (`config-loader.js`)
  - Rendered above the header across pages from Supabase `site_settings`
  - Configurable enabled toggle, badge text (e.g., `UPCOMING`, `LIVE`), plain-text message, and CTA button label/URL
  - User dismiss button with **auto-incrementing `announcement_id`** versioning (so dismissed visitors see newly updated announcements)
  - Zero-layout-jump handling (`overflow-anchor: none` and initial scroll offset protection)
- **Events Archive (`/events/`) & Detail Pages (`/event.html?slug=...`, `/events/:slug`)**
  - Upcoming and past event listings with category, mode (in-person/online), speaker(s), tier badge, dates in IST, and venue details
  - Individual event detail page with inline registration support and direct link to `/events/register/?slug=...`
- **Core Team Directory (`/team/`)**
  - Department-grouped leadership and community team cards
  - Photos (`assets/team/*.webp`), roles, department icons, custom sort order, and social links
  - Editable page headline and department structure from Mission Control
- **Blog Series & Posts (`/blog/`, `/blog/series/:slug`, `/blog/:slug`)**
  - Grouped blog series view and individual story cards linking to external/published articles (Dev.to, Medium, GitHub, Blogger/Blogspot, etc.)
  - Series accent tones, cover/preview images, authors, and short markdown descriptions
- **Resources & Student Perks Hub (`/resources/`, `/perks`)**
  - Curated developer roadmaps, Google Cloud/AI Studio tools, GitHub repositories, learning guides, and student perks
- **Join & Onboarding (`/join/`, `/contact`)**
  - Chapter onboarding flow and official destinations (Discord, GitHub, official GDG Community platform, Instagram/socials)
  - Dynamic social links grid driven by Mission Control Settings (only visible/enabled entries with valid URLs are shown)
  - Primary and secondary official contact emails hydrated dynamically across pages
- **Privacy Policy (`/privacy/`)**
  - Data retention policy, analytics disclosure, certificate data purge terms, and community privacy contact
- **Custom 404 Page (`404.html`)**
  - Branded error page containing the hidden **404 Dino Discovery** Easter egg

---

## 2. Built-In Event Registration & Digital Pass (`/events/register/`, `/register`)

- **Supabase-Backed On-Site Registration (`event-register.js`)**
  - **Custom accessible event switcher popover** (`#reg-top-event-select` / `#reg-picker-menu`, `role="listbox"` / `role="option"`):
    - Grouped into **Open for registration** and **Past sessions**
    - Mini calendar date badges, live status indicator dot, active Google Blue checkmark
    - Live seat availability count (e.g., `119 of 120 seats left`) or `Completed session` label
    - Click-outside and `Escape` close handling
  - Event summary poster card (image cover with scrim or procedural accented artwork grid + date stamp, mode/category pills, specs list, perks list, and capacity progress bar)
  - Optional seat capacity limit (`max_capacity`) that automatically tracks remaining seats and closes registration when full
  - Dynamic per-event custom questions (`custom_questions`: text, textarea, select with custom SVG chevron, checkbox, etc.)
  - Automatic Full Name, Email Address, and optional Roll Number / Student ID fields
  - Duplicate submission handling & live inline error/status feedback
  - Graceful fallback to external RSVP URL when `registration_enabled` is turned off
  - LocalStorage persistence so returning attendees can reopen their pass
- **Two-Part Horizontal Tear-Off Digital Boarding Pass**
  - Dark-navy main ticket stub with Google 4-color accent bar, grid background, admit badge, category, event headline, attendee/roll/date/time/venue grid, and email/host footer
  - Transparent CSS-masked perforated punch-hole seam & dashed tear line (responsive vertical stack on mobile)
  - White tear-off stub featuring:
    - Client-side generated SVG QR code (`qr-svg.js`, byte mode, EC level M, versions 1–10)
    - Monospace ticket/pass code
    - Decorative barcode strip
  - Action toolbar:
    - **Copy Pass Code**
    - **Add to Google Calendar** (pre-filled calendar event link)
    - **Print / Save Pass** (dedicated `@media print` ticket stylesheet)
    - **Download PNG Ticket** (`1280×520` Canvas export matching the live pass design)
    - **Register another person**

---

## 3. Certificates & Credential Verification

- **Instant Certificate Claim Portal (`/certificates/`)** (`cert-engine.js`)
  - Lists claimable events via `list_certificate_events()` RPC
  - Supports formal rosters (**Name + Roll Number or Email**) and informal **name-only** rosters (e.g., Q&A sessions)
  - Server-side rate-limiting / claim attempt tracking (`claim_attempts`) and credential receipts (`credential_receipts`)
  - **Self-contained rendering engine (`cert-engine.js`)**:
    - HTML sanitization & placeholder templating (`DEFAULT_FIELDS`, `FIELD_DEFS`, `PLACEHOLDERS`)
    - Automatic long-name font sizing (`fitName`)
    - Base64-embedded font CSS caching for crisp Canvas output
    - Rendered live as a responsive canvas image preview (with iframe fallback)
  - **Export options**:
    - Download **A4 Landscape PDF** (`jsPDF` — self-hosted `/assets/vendor/` with SRI-pinned cdnjs fallback)
    - Download **PNG** (`html2canvas` — self-hosted with SRI-pinned cdnjs fallback)
    - **Copy PNG directly to clipboard** (`ClipboardItem` API)
- **Public Verification (`/verify/`, `/verify/:code`)**
  - Validates certificate authenticity via `verify_certificate(p_code)` RPC
  - Displays verified recipient/event credential status and receipt metadata
- **Automated Data Retention & Cleanup**
  - Scheduled purge logic via `purge_expired_certificate_data()` SQL RPC + `purge-expired-certificate-data` Edge Function (**v2 live**, `POST`-only with constant-time `x-cron-secret`; configure `CRON_SECRET` secret before scheduling)

---

## 4. Community Leaderboard (`/leaderboard/`)

- **Live Standings (`leaderboard.js`)**
  - Main community leaderboard grouped by academic period / semester (`leaderboard_periods`) with fixed activity point rules (`point_rules`)
  - Separate **sponsored-programme leaderboards** (`sponsored_leaderboards`) with manually entered totals
  - Private student emails are hashed before storage in `community_points`
- **Rich Interactive UI**
  - **3D Perspective Podium** with count-up animation, sparkles, and confetti
  - Track lanes & expandable accordion row details
  - League tier chips (`dia`, `gold`, `silv`, `bronze`)
  - **"This is me" pinned bottom bar** showing your rank, points, gap note to the next rank, **"Find me"** jump button, and clear button
  - **Canvas Share Card generator** — exports a leaderboard rank card image via Web Share API (`navigator.canShare`) or direct PNG download

---

## 5. Gamification, Easter Eggs & Live Prize Wheel

- **Easter Egg Hunt (`/easter-eggs/`)** (`egg-hunt.js`, `egg-hunt-data.js`, `egg-triggers.js`)
  - 12 live-event mobile- and desktop-friendly interactive secrets with hints, icons, and point values:
    1. **Confetti Rave** (20 pts) — 4-way horizontal wiggle
    2. **Google Gravity** (30 pts) — Hold the hero title
    3. **8-Bit Mario Coin** (15 pts) — Triple-tap the chapter logo
    4. **Root Hacker Terminal** (35 pts) — Triple-tap the footer copyright
    5. **Bugdroid Runner** (30 pts) — Secret game in the clouds
    6. **Google 4-Color Synth** (20 pts) — Tap the 4 Google dots in order
    7. **Do a Barrel Roll** (25 pts) — Search `"barrel roll"` or press `R`
    8. **Gemini AI Roast** (20 pts) — Hold the glowing spark in hero
    9. **Speed Tap Combo** (15 pts) — Rapidly tap `"Join"` 5 times
    10. **CRT TV Power-Down** (20 pts) — Type `"crt"` or triple-tap Menu
    11. **404 Dino Discovery** (15 pts) — Secret Dino on `/404.html`
    12. **Chapter Passcode** (10 pts) — Type `"sru"` or `"gdg"` in search
- **Developer Easter Eggs & Console CLI (`easter-eggs.js`)**
  - Styled developer console greeting exposing `window.gdg`:
    - `gdg.confetti()` — Google 4-color confetti cannon
    - `gdg.matrix()` — Phosphorescent green Matrix hacker theme toggle
    - Command palette shortcut launcher
  - *(Note: Konami code listener is implemented in code but disabled for launch via `KONAMI_ENABLED = false`.)*
- **Live Prize Wheel (`/wheel/`)** (`wheel.js`)
  - Public real-time number reel (1–999) and prize wheel view synced with Supabase (`easter_egg_wheel_state`, `easter_egg_wheel_numbers`)

---

## 6. Member Badges & Staged Member Pass / Profiles

- **Member Badge Unlock (`/member-badge/`, `/member-badge.html`)** — *Active*
  - Enrolled chapter members enter active passcodes (managed in Mission Control) to unlock and export their verified digital badge/pass
- **Member Pass Studio Shortcut** (`member-pass.js`)
  - Launchable via the Command Palette (`openMemberPassStudio`)
- **Member Directory & Public Profiles** (`/members/`, `/profiles`, `/directory`, `/u/*`, `/profile.html`) — *Temporarily redirected to `/` in `_redirects` until post-launch*
  - Static JSON profile index (`data/profiles-index.json` + `data/profiles/*.json`) + live Supabase stats (`get_member_stats` RPC)
  - 4 progression levels (`Explorer`, `Builder`, `Innovator`, `Vanguard`)
  - 5 card skins (`Google Blue`, `Google Red`, `Google Yellow`, `Google Green`, `Terminal Dark`)
  - 30 curated SVG avatars (`assets/avatars/avatar-01.svg`–`30.svg`) plus custom photo support
  - Bio, About Me story, coding languages, tools, skills, interests, hobbies, dynamic workshops list, GitHub/LinkedIn/Portfolio/Email links
  - Granular toggles for Download Card (PNG), Resume (PDF/custom URL), Print/Laminate, Copy Link, Check-in QR, and per-section public visibility

---

## 7. Interactive UX, Navigation & Visual System

- **Developer Command Palette (`Ctrl+K` / `Cmd+K`)** (`command-palette.js`)
  - Keyboard-first spotlight modal searching all public routes, Member Pass Studio, Confetti Cannon, Matrix Theme toggle, Discord/GitHub/GDG official links, and Mission Control
  - Prepared hook for member directory search (currently paused until `/members/` launches)
- **Light & Dark Theme Toggle** (`theme-carousel.js`)
  - Persistent theme preference across public pages and separate admin theme (`mc_admin_theme`) inside Mission Control
- **Navigation & Motion System** (`menu.js`, `nav-effects.js`, `page-transitions.js`, `title-transition.js`, `card-tilt.js`, `card-system.js`, `ui-failsafes.js`)
  - Gliding lens highlight under nav links
  - Scroll-condensing / auto-hiding sticky header with cursor-following light effect
  - Radial Menu button reveal with staggered link animation, backdrop dismiss, and bfcache safety
  - 3D glassmorphic curtain page transitions
  - Split-letter rising title transitions
  - Card spotlight cursor glow & 3D perspective tilt
  - Scroll reveal animations
  - Unified card rendering system (`GDG16` / `card-system.js`) shared between public pages and Mission Control live previews

---

## 8. Mission Control Admin Dashboard (`/admin/`, `/mission-control`, `/portal`)

Secured by **Supabase Auth + `admin_users` allowlist + PostgreSQL RLS** (client UI never enforces security alone).

### Core Shell (`mission-control.js`)
- Grouped sidebar navigation (Home, Launch day, Events, Certificates & passes, Website content, Admin)
- Light/dark admin theme toggle
- Quick-search command palette (`Ctrl+K`) searching events, team members, blog posts, resources, and quick-create actions
- Slide-over drawers with **unsaved-changes discard confirmation**
- Accessible confirm dialogs, toast notifications, and loading states
- IST (`Asia/Kolkata`) timezone conversion helpers (`istToIso`, `isoToIst`)
- On-demand lazy loading of admin screen modules

### Overview & Activity Log (`mc-overview.js`, `mc-settings.js`)
- Live chapter KPI cards (Published Events, drafts, Certificates Open, team count, blog/resource counts, Easter Egg stats)
- Actionable **"Needs attention"** queue (events missing registration links, upcoming drafts, past events missing attendance, unconfigured certificates, team members missing photos, draft team profiles)
- Audit / Activity Log tracking `create`, `update`, `delete`, `check_in`, `sync_registrations`, `import_html_team`, `sync_team`, and `reorder` actions

### Content Studio (`mc-content.js`) — Events, Blog Series, Blog Posts, Resources
- **Split-pane Studio editor** with toggleable **100% authentic live attendee preview** rendered via `GDG16` and production CSS
- **Markdown editor** with `Write` / `Live preview` tabs (bold, italic, headings, bullets, links, code, blockquotes)
- Search, status filter chips with counts (`All`, `Published`, `Draft`, etc.), duplicate item, and delete actions
- **One-click "Sync defaults to database"** banner for seeding initial content into Supabase
- **Events Manager**: categories, modes, speakers, tiers, pin as "Next session", built-in registration toggle, seat capacity (`max_capacity`), external RSVP fallback, and **dynamic custom registration question builder**
- **Blog Series & Blog Posts**: series linkage, accent tone previews, and **one-click "Fetch article details"** button calling the `fetch-blog-metadata` Edge Function (auto-fills title, author, description, preview image for Blogger/Blogspot/article URLs)
- **Resources Manager**: URL, description, category, visibility, and live card preview

### Event Registrations Manager (`mc-registrations.js`)
- Linked directly from each event in Mission Control (`#/registrations?event=<id>`)
- Summary counters (active, confirmed, checked-in, cancelled, capacity remaining)
- Search by name, email, roll number, or pass code; filter by Active / Checked in / Not checked in / Cancelled
- Door check-in (`admin_check_in_registration` RPC), cancel, restore, and delete actions
- Inspect custom question responses per attendee
- Copy event registration link
- **Export filtered CSV roster** (RFC-4180 escaped)
- **One-click Sync to Attendance** (`sync_registrations_to_attendance` RPC) so checked-in or confirmed registrants can immediately claim certificates

### Attendance & Certificates Studio (`certificates-admin.js`)
- **Attendance Screen**:
  - CSV/TXT file upload or paste-a-list importer (up to 10,000 rows)
  - Supports **Name + Roll No / Email + optional Status**, or **name-only** rosters for informal Q&A sessions
  - Replace-existing toggle, inline 5-row preview table, duplicate/invalid-email/conflict validation, and downloadable sample CSV
  - Searchable attendance table with inline delete
  - **Live QR Check-in Scanner** (`openLiveQrScanner`) with camera switching (`Flip Camera`) + manual check-in fallback
  - **Email Links / Mail-Merge Dispatcher** (`openEmailDispatcher`): copy BCC email list, export Mail-Merge CSV for Gmail, and hook for optional `send-certificate-emails` Cloud Function (graceful fallback when undeployed)
- **Certificates Studio**:
  - Visual inline **`contenteditable` WYSIWYG certificate canvas**
  - Section 1: Content & Details (titles, tags, custom GDG logo upload/offset/reset, track, skills, syllabus, curriculum bullets, custom field definitions)
  - Section 2: Signatories management
  - Section 3: Partner & Collaborator Logos (upload to `certificate-logos` storage bucket, configurable limits)
  - Section 4: Bulk Export & Roster tools
  - Per-event claim toggle (`claims_enabled`) and global certificate settings (`certificate_global_settings`)

### Team Manager (`mc-team.js`)
- Manage team members, departments, sort order, and team page headline/copy
- **Same-origin iframe live card preview** (`team-card-preview.html`)
- **In-browser photo cropper & repositioner** (pointer drag + zoom slider, exports `webp` at 0.9 quality) + upload/remove photo
- **Drag-and-drop reordering** inside departments

### Member Badges & Member Profiles Studio (`mc-settings.js`, `mc-profiles.js`)
- **Member Badges**: Create, view, and manage active passcodes unlocking `/member-badge/`
- **Member Profiles Studio**: Full editor for every member profile (studio-only or synced), 30-avatar picker, 5 skins, bio/skills/workshops editor, section/export visibility toggles, hide/withdraw/delete RPCs (`admin_set_member_hidden`, `admin_delete_member_profile`, `admin_update_member_profile`, `admin_member_overview`), real-time preview, and deep-linking (`?edit=:handle`)

### Easter Egg Hunt Console (`mc-easter.js`)
- 4-tab live-event control center synced via Supabase Realtime:
  - **Console**: Live wheel controls (spin/stop/redraw/reset RPCs) + top-10 leaderboard + live stats (players, total points, entrants, in draw, no-number entrants, prizes left)
  - **Players**: Searchable player roster, points entry, random unused wheel number assignment (1–999), CSV export
  - **Prizes**: Create, order, and track prize availability/winners
  - **Setup**: Rules text editor & countdown timer configuration (title, IST end time, enable toggle)

### Leaderboard Manager (`mc-settings.js`)
- Create/publish/pause/delete academic periods (`leaderboard_periods`)
- Manage fixed activity point rules (`point_rules`)
- Manage separate sponsored-programme leaderboards (`sponsored_leaderboards`)
- Award community points (with automatic email hashing) and inspect recent point entries

### Site Settings & Backup (`mc-settings.js`)
- **Announcement Bar** editor with live preview and version bump
- **Official Contact** emails (primary privacy contact + secondary chapter email)
- **Social Links** manager (6 defaults + add/remove custom platforms with label, URL, icon mark, description, visibility toggle, and display order)
- **Homepage Hero Copy** & **Community Introduction** text editors
- **Full Chapter Backup & Export** — one-click `.json` snapshot downloading events, team members, departments, blog posts, resources, and site settings

---

## 9. Edge Worker, Backend, PWA, Security & CI

### Cloudflare Pages & Edge Worker (`worker.js`, `wrangler.toml`, `_headers`, `_redirects`)
- **Dynamic SVG Open Graph Images**:
  - `/api/og/profile` — 1200×630 verified member credential card
  - `/api/og/cert` — 1200×630 certificate credential card
- **Server-Side OG Meta Injection** for social scrapers (LinkedIn, WhatsApp, X, Discord)
- **Clean URL Routing & Redirects (`_redirects`)**: Canonical trailing slashes, `/events/:slug`, `/events/register/:slug`, `/verify/:code`, `/blog/series/:slug`, `/blog/:slug`, `/register`, `/perks`, `/contact`, `/admin`, `/mission-control`, `/portal`, and temporary `302` redirects for staged member directory routes
- **Security Headers & CSP (`_headers`)**:
  - HSTS (`max-age=31536000`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (`SAMEORIGIN` for `team-card-preview.html`), `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` locking camera/mic/geo/payment
  - Strict route-scoped Content Security Policies (allowing `frame-src 'self' blob: data:` on `/certificates/`, `/verify/`, and `/admin/`)
  - Granular Cache-Control (`immutable` for fonts & vendor libs, `no-cache`/`no-store` for HTML, `/admin/`, `config.js`, and `sw.js`)
- **SEO & Discovery**: `robots.txt`, `sitemap.xml`, `sitemap.txt`, and Google Search Console verification (`google082a07f6d7b74086.html`)

### Progressive Web App (`manifest.webmanifest`, `sw.js`, `pwa.js`)
- Installable web app manifest (`standalone`, portrait-primary, Google Blue `#4285F4` theme, SVG/192px/512px icons)
- Service worker caching & offline browsing
- Live **Offline Campus Mode** / **Connection restored** status toast (`pwa.js`)

### Supabase Backend (`supabase/`)
- **Core tables (via migrations)**: `events`, `event_registrations`, `team_members`, `team_departments`, `blog_entries`, `blog_series`, `resources`, `site_settings`, `admin_users`, `attendance_records`, `certificate_global_settings`, `event_certificates`, `event_partners`, `credential_receipts`, `claim_attempts`, `cert_audit_log`, `leaderboard_periods`, `point_rules`, `sponsored_leaderboards`, `community_points`, `easter_egg_participants`, `easter_egg_prizes`, `easter_egg_settings`, `easter_egg_wheel_state`, `member_profiles`
- **Public Views (`security_invoker = true`)**: `public_event_list`, `public_site_settings`, `public_main_leaderboard`, `easter_egg_wheel_numbers`
- **Key RPC Functions**: `register_for_event`, `get_event_registration_counts`, `admin_check_in_registration`, `sync_registrations_to_attendance`, `claim_certificate`, `list_certificate_events`, `verify_certificate`, `import_attendance_roster`, `purge_expired_certificate_data`, `easter_egg_wheel_stop`, `easter_egg_wheel_redraw`, `easter_egg_wheel_reset`, `get_member_stats`, `admin_member_overview`, `admin_set_member_hidden`, `admin_update_member_profile`, `admin_delete_member_profile`
- **Storage Buckets (6 total, migration-managed)**: Public `site-assets` (5 MB), `event-banners` (2 MB), `resource-files` (50 MB); Private `certificate-logos` (1 MB, `has_perm('certificates')`), `brand-portal-assets` (50 MB, `brand_portal` / `brand_portal_manage`), `id-card-assets` (15 MB, `id_studio`)
- **Edge Functions (`supabase/functions/`, all 3 live)**:
  - `claim-certificate` (**v15**, incl. `H-18` signed URLs) — Strict exact-origin CORS + rate-limited attendance-based certificate claim handling
  - `fetch-blog-metadata` (**v7**) — Caller-JWT `has_perm('blog')` (Auth0 + Supabase compatible), safe size-limited HTML metadata scraper
  - `purge-expired-certificate-data` (**v2**) — `POST`-only, constant-time `x-cron-secret` protected cleanup of expired certificate rows & storage objects
- **SQL Bootstrap & Sample Scripts**: `full-setup.sql`, `sample-event-setup.sql`, `sync-public-site-data.sql`, `run-in-sql-editor.sql`

### CI & Repository Tooling (`.github/workflows/ci.yml`, `scripts/`)
- **GitHub Actions CI**: Automated JS syntax checks (`cloudflare-pages-site`, `worker.js`, `scripts/cache-bust.js`), Python `py_compile` checks (`scripts/*.py`), broken-link checks, security attribute checks, `sw.js` `CORE_SHELLS` existence check, and `?v=` asset version consistency checks across public and portal directories.
- **Key Scripts**:
  - `scripts/cache-bust.js` — Consistent `?v=...` cache-busting across HTML files
  - `scripts/build-profiles.py` — Member profile JSON generator pipeline
  - `scripts/build-cert-fonts.py` / `scripts/download-cert-fonts.ps1` — Certificate embedded font builder
  - `scripts/check-supabase-live.py` — Live Supabase health check
  - `scripts/git-push-helper.py` — Git commit/push helper
