# CLAUDE.md — Project Guide & Context

This document provides architecture, conventions, and operational context for **GDG on Campus SR University** (`gdgsru`). When working on this codebase, follow these patterns strictly.

> **Development Credit:** This entire platform was built using AI (**Antigravity**, **Gemini**, **Claude**, and **ChatGPT**) with extensive review and verification checks. Models used: **Flash 3.8**, **Sonnet 5.5**, **Opus**, **GPT**, **Gemini Carbon**, **Helium**, and **Hydrogen**. Sole human involved: **Narayan Bora**.

---

## 1. Project Philosophy & Tech Stack

- **Zero-Build Architecture:** No Vite, Webpack, Babel, or npm compilation steps. Pure HTML5, CSS3, and ES6+ JavaScript under `cloudflare-pages-site/`.
- **Hosting:** Cloudflare Pages (`cloudflare-pages-site/` with `_headers` and `_redirects`) + optional Cloudflare Worker (`worker.js` for dynamic SVG OG images and crawler meta tags).
- **Backend & Database:** [Supabase](https://supabase.com) (PostgreSQL 15+, PostgREST, RLS, Views, RPCs, Edge Functions, Storage, Realtime).
- **Admin Authentication:** Auth0 Third-Party Auth (OAuth 2.0 + PKCE) via `assets/admin/mc-auth0.js`, whitelist-only (`public.admin_whitelist_emails`), granular RBAC (`has_perm()`, `is_owner()`), plus fallback email login.
- **Design System:** Google Sans Flex typography, Google four-colour palette (`#4285F4`, `#EA4335`, `#FBBC04`, `#34A853`), `1280px` fluid desktop grid, full-bleed `.page-intro` bands, Light/Dark themes, flat editorial buttons & chips, shared custom dropdowns (`custom-select.css`/`.js`).

---

## 2. Directory Structure

```text
├── README.md                  # Project overview, routes & quick checks
├── ARCHITECTURE.md            # System architecture, ERD & RLS specification
├── CONTRIBUTING.md            # Branching, cache-busting & PR conventions
├── CLAUDE.md                  # This context guide
├── worker.js                  # Optional Cloudflare Worker (OG images & bot meta)
├── wrangler.toml              # Cloudflare Worker config
│
├── cloudflare-pages-site/     # Production static web app & Mission Control
│   ├── admin/index.html       # Mission Control shell (3-column editorial console)
│   ├── assets/
│   │   ├── admin/             # Mission Control modules (mc-content, mc-easter, mc-registrations, certificates-admin, mc-profiles, mc-access, mc-auth0, mc-studio, mc-queue, mc-console-design.css, etc.)
│   │   ├── css/               # site-base.css (shared), trimmed page-*.css, site-nav.css, custom-select.css, page-projects.css
│   │   ├── data/              # Master certificate template HTML & seed defaults
│   │   ├── fonts/             # Self-hosted Google Sans Flex & Code WOFF2 fonts
│   │   └── js/                # config-loader.js, card-system.js, projects.js, event-register.js, cert-engine.js, custom-select.js, page-visibility-guard.js
│   ├── blog/                  # Blog series & stories (hybrid Spotlight cards)
│   ├── certificates/          # On-demand browser certificate claim portal
│   ├── easter-eggs/ & wheel/  # Launch-day hunt & live spin wheel
│   ├── events/ & events/register/  # Event calendar/list + registration & QR pass
│   ├── join/                  # Community onboarding
│   ├── leaderboard/           # Points & community ranking
│   ├── member-badge/          # Passcode-gated member pass studio
│   ├── members/               # Member directory (+ /u/:handle via profile.html)
│   ├── privacy/               # Chapter privacy policy
│   ├── projects/              # Student Project Showcase (Spotlight cards)
│   ├── resources/             # Resource Hub & Library (Spotlight cards + freshness badges)
│   ├── team/                  # Leadership (3-column) & team directory
│   ├── verify/                # Public credential verification
│   ├── config.js              # Public Supabase URL/anon key & Auth0 SPA config
│   ├── sw.js                  # Service worker (currently gdg-sru-v176; excludes private portals)
│   └── _redirects / _headers  # Cloudflare Pages routing & security headers
│
├── supabase/
│   ├── MIGRATIONS.md           # Exact live-vs-repo reconciliation & safe DB change rules
│   ├── live-schema-reference.sql # Read-only snapshot of live Postgres tables, views & RLS
│   ├── full-setup.sql          # Historical bootstrap snapshot for fresh projects only
│   ├── migrations/             # 39 sequential timestamped SQL migrations
│   ├── functions/              # claim-certificate v15, fetch-blog-metadata v7, purge-expired-certificate-data v2
│   └── README.md               # Migration & RLS notes
│
├── scripts/                    # Reusable utilities (build-profiles.py, build-cert-fonts.py, cache-bust.js, git-push-helper.py, check-supabase-live.py, test-live-suite.py)
└── docs/                       # auth0-setup.md, deployment-guide.md, features.md, member-pass-guide.md, workflows-and-architecture.md
```

---

## 3. Core Architectural Subsystems

- **Shared CSS & Performance:** `site-base.css` and `site-shared-pages.css` hold cascade-safe common rules extracted from the 12 `page-*.css` files (precached by `sw.js`). `/admin/` lazy-loads `site-base.css` and preview CSS only when opening an editor Studio.
- **Spotlight & Hybrid Cards:**
  - `GDG16.perk()` (`assets/js/card-system.js`) renders Spotlight cards on `/resources/`, `/projects/`, and Event Outcome pages.
  - `renderSeriesCard()` (`assets/js/config-loader.js`) renders hybrid `.bs-spot` Blog Series cards shared across `/` and `/blog/`.
- **Home Page Series Sync:** Mission Control → Blog → Series toggles pin specific series to `/` via `site_settings.home_blog_series` (exposed by `public_site_settings`).
- **Unified Auth & Creative Portals:** Shared `assets/shared/gdg-auth-core.js` (`GDGAuthCore`) gates `/admin/`, `/studio/`, `/brand-portal/` (9 tools, private `brand-portal-assets` bucket), and `/id-portal/` (CR80 ID cards, `public.id_cards` + `id-card-assets`, locked permanent branding).
- **Dynamic Config & Visibility:** `config-loader.js` + `page-visibility-guard.js` apply `site_settings.page_visibility` (independent `Public`, `Nav Bar`, and `Menu` toggles per page).
- **Certificate Engine:** On-demand browser rendering via `assets/js/cert-engine.js` and master template `assets/data/certificate-default-template.html`. Never replace the master artwork with generic HTML.
- **Brand & Naming Conventions:** Formal name `GDG on Campus SR University` · Short name `GDG on Campus SRU` · Official email `gdg@sru.edu.in` · Web tagline `Build. Learn. Connect.` · Locked CR80 ID card tagline `CONNECT • LEARN • GROW`.
- **Mission Control (`/admin/`):** 3-column editorial Light/Dark workstation with Auth0 PKCE login, RBAC permissions, Event/Blog Studio with live attendee preview, 3-toggle Page Visibility, and auto-logout.

---

## 4. Key Conventions & Pitfalls to Avoid

1. **Do NOT add npm build steps:** Everything runs natively in the browser.
2. **Do NOT touch the homepage startup intro** (`intro.js`, `startup-intro.css`, inline `gi-on` in `index.html`).
3. **Auth0 non-UUID `sub`:** Always use `public.safe_auth_uid()` in SQL (never raw `auth.uid()`). On the client, validate UUID format before writing `created_by` / `updated_by`.
4. **Never call admin functions in `anon` RLS policies:** Keep public policies restricted to simple status/visibility checks or allowlisted views.
5. **Preserve Master Certificate Artwork:** Keep `assets/data/certificate-default-template.html` intact.
6. **Cache-Busting & CI:** All HTML references to the same CSS/JS file must share the exact same `?v=...` string (enforced by `.github/workflows/ci.yml`). Bump `CACHE_NAME` in `sw.js` when changing core shells or shared assets.
7. **Links & XSS:** Escape dynamic HTML with `esc()`. Add `rel="noopener noreferrer"` on external `target="_blank"` links.
8. **Use shared custom dropdowns:** Rely on `custom-select.css`/`.js` instead of unstyled native selects.
