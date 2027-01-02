# GDG on Campus · SR University Website

Official web platform for **Google Developer Groups on Campus at SR University, Warangal** — live at [gdgsru.pages.dev](https://gdgsru.pages.dev).

[![Site CI Checks](https://github.com/gdgsru/website/actions/workflows/ci.yml/badge.svg)](https://github.com/gdgsru/website/actions/workflows/ci.yml)

> **Built With AI & Extensive Review:** This entire platform was designed, built, audited, and refined using AI — **Antigravity**, **Gemini**, **Claude**, and **ChatGPT** — backed by extensive manual and automated review, CI checks, live RLS testing, and visual verification.
> - **Models used:** Flash 3.8, Sonnet 5.5, Opus, GPT, Gemini Carbon, Helium, and Hydrogen
> - **Sole human involved:** **Narayan Bora**

## Stack
- **Frontend:** Zero-build static HTML5, CSS3, and ES6+ JavaScript under `cloudflare-pages-site/` (`site-base.css` shared base sheet + per-page CSS + `site-nav.css` + `custom-select.css`).
- **Backend:** Supabase (PostgreSQL 17, Row Level Security, Views, RPCs, Storage, Realtime, Edge Functions).
- **Admin Auth:** Auth0 Third-Party Auth (OAuth 2.0 + PKCE) with whitelist-only access and per-section RBAC (`is_owner`, `permissions`), plus fallback email sign-in.
- **Hosting:** Cloudflare Pages (`cloudflare-pages-site/` with `_headers` and `_redirects`) + optional Cloudflare Worker (`worker.js` via `wrangler.toml` for dynamic OG cards).
- **PWA / Caching:** Service Worker (`sw.js`, currently `gdg-sru-v176`) precaching 56 core public shells (`~2.37 MB`; excludes `/admin/`, `/studio/`, `/brand-portal/`, `/id-portal/`, `/api/`).

## Design & Layout Highlights
- Unified **`1280px` fluid desktop grid** with **full-bleed edge-to-edge `.page-intro` bands** and `65ch` prose widths.
- **Signature Spotlight cards (`GDG16.perk`)** on `/resources/` (Free Resources & GDG on Campus SRU Library), `/projects/`, and Event Outcome pages.
- **Hybrid Blog Series cards (`.bs-spot`)** combining the geometric blog cover shapes with Spotlight beam framing on both `/` and `/blog/`.
- **Synced Home Page Blog Series** controlled directly from **Mission Control → Blog → Series** (`site_settings.home_blog_series`).
- **Site-wide custom dropdowns** (`custom-select.css` / `custom-select.js`) with Light and Dark themes.
- **Right-sized 3-column Leadership grid** on `/team/`.

## Key Routes
| Route | Description |
|---|---|
| `/` | Chapter homepage (hero, next session, synced blog series, tracks) |
| `/events/` | Upcoming & past events (List / Month Calendar + `.ics` export) |
| `/events/register/` | On-site event registration form & digital QR boarding pass |
| `/event.html?slug=...` | Event detail & permanent outcome/recap page (with linked Spotlight projects) |
| `/projects/` | Student-built project showcase (Spotlight cards + single-row filter bar) |
| `/team/` | Leadership & community team directory (3-across leadership cards) |
| `/blog/` | Blog series & stories (hybrid Spotlight cards) |
| `/post.html?slug=...` | Native Markdown blog reader (`/blog/read/:slug` rewrite) |
| `/resources/` | Student perks, learning links & freshness badges (Spotlight cards) |
| `/certificates/` | Instant browser-side certificate claim portal |
| `/verify/` | Public credential verification |
| `/leaderboard/` | Community points & leaderboard |
| `/member-badge/` | Passcode-gated member pass studio |
| `/members/` | Member directory & `/u/:handle` public profiles |
| `/join/` | Onboarding & chapter links |
| `/easter-eggs/` & `/wheel/` | Launch-day hunt portal & live spin wheel |
| `/admin/` | Mission Control console (editorial 3-column Light/Dark workstation: events, registrations, check-in, certificates, merged Blog Posts/Series + Home pinning, projects, resources, team, Community Queue, Design Studio control plane, 3-toggle Page/Nav/Menu visibility, RBAC access & settings) |
| `/studio/` | Unified private Design Studio hub (`GDGAuthCore`-gated; toggles via `site_settings.studio_tools`) |
| `/brand-portal/` | Private Brand Asset Portal (9 tools & studios backed by private `brand-portal-assets` bucket) |
| `/id-portal/` | Private CR80 ID Card Studio backed by `public.id_cards` + `id-card-assets` (`id_studio` RBAC) |
| `/privacy/` | Chapter privacy policy |

*(Any public page — as well as its top **Nav Bar** and **Menu** drawer links — can be toggled on/off live from **Mission Control → Page Visibility**.)*

## Repository Layout
```text
cloudflare-pages-site/   Static web app, assets, Mission Control (/admin/), sw.js, _headers, _redirects
  admin/                 Mission Control HTML shell (lazy-loads preview CSS only when Studio opens)
  assets/admin/          Mission Control console modules, editorial Light/Dark theme, Auth0 PKCE client
  assets/css/            Shared site-base.css + trimmed page-*.css, site-nav.css, custom-select.css
  assets/js/             Public site scripts (config-loader, card-system, projects, event-register, custom-select, page-visibility-guard, etc.)
  assets/data/           Static public profile JSON & certificate template defaults
supabase/
  MIGRATIONS.md          Exact live-vs-repo reconciliation & safe change rules (read first!)
  live-schema-reference.sql  Read-only ground-truth snapshot of live Postgres schema & policies
  migrations/            39 ordered SQL schema, RLS & security migrations
  functions/             Supabase Edge Functions (claim-certificate v15, fetch-blog-metadata v7, purge-expired-certificate-data v2)
  README.md              Database setup & migration guide
scripts/                 Reusable utilities (build-profiles.py, build-cert-fonts.py, cache-bust.js, git-push-helper.py, check-supabase-live.py, test-live-suite.py)
docs/                    auth0-setup.md, deployment-guide.md, features.md, member-pass-guide.md, workflows-and-architecture.md
worker.js                Cloudflare Worker for dynamic SVG OG images & bot meta injection
.github/                 CI workflow, PR template, and issue templates
```

## Documentation
- **Production Setup & Deployment:** [docs/deployment-guide.md](docs/deployment-guide.md)
- **System Architecture & ERD:** [ARCHITECTURE.md](ARCHITECTURE.md)

## Naming & Brand Conventions
- **Formal Chapter Name:** `GDG on Campus SR University` (**Short:** `GDG on Campus SRU`)
- **Official Contact Email:** `gdg@sru.edu.in`
- **Taglines:** `Build. Learn. Connect.` on the public website · `CONNECT • LEARN • GROW` on locked CR80 ID cards (`/id-portal/`)
- **Connected Workflows:** [docs/workflows-and-architecture.md](docs/workflows-and-architecture.md)
- **Complete Feature Inventory:** [docs/features.md](docs/features.md)
- **Project Context & Conventions:** [CLAUDE.md](CLAUDE.md)
- **Auth0 & Mission Control Setup:** [docs/auth0-setup.md](docs/auth0-setup.md)
- **Member Pass Pipeline:** [docs/member-pass-guide.md](docs/member-pass-guide.md)
- **Database & Migrations:** [supabase/README.md](supabase/README.md)
- **Contributing Guide:** [CONTRIBUTING.md](CONTRIBUTING.md)

## Quick Checks
```bash
# Cache-bust JS/CSS asset tags consistently across all HTML files
node scripts/cache-bust.js 20261222-1

# Syntax check worker & service worker
node --check worker.js
node --check cloudflare-pages-site/sw.js
```

## Security Notes
- `cloudflare-pages-site/config.js` contains only **public client values** (Supabase publishable key, Auth0 SPA domain & client ID). Never commit `service_role` keys, client secrets, `.env` files, `verified_responses.csv`, `build/`, or `supabase/.temp/`.
- All `public` tables enforce Row Level Security (RLS). Admin writes are gated by `has_perm(...)` / `is_owner()` / `is_admin()`.
- Auth0 JWT `sub` values are text strings (not UUIDs); always use `public.safe_auth_uid()` in SQL instead of raw `auth.uid()`.
