# GDG on Campus · SR University Website

Official web platform for **Google Developer Groups on Campus at SR University, Warangal** — live at [gdgsru.pages.dev](https://gdgsru.pages.dev).

[![Site CI Checks](https://github.com/gdgsru/website/actions/workflows/ci.yml/badge.svg)](https://github.com/gdgsru/website/actions/workflows/ci.yml)

## Stack
- **Frontend:** Static HTML5, CSS3, and ES6+ JavaScript under `cloudflare-pages-site/` (no bundler or build step required).
- **Backend:** Supabase (PostgreSQL, Row Level Security, Auth, Storage, Edge Functions).
- **Admin Auth:** Auth0 Third-Party Auth (OAuth 2.0 + PKCE) with Supabase RLS per-user RBAC checkboxes (`is_owner`, `permissions`), plus fallback email sign-in.
- **Hosting:** Cloudflare Pages (`cloudflare-pages-site/` with `_headers` and `_redirects`) + optional Cloudflare Worker (`worker.js` via `wrangler.toml` for dynamic OG cards).

## Key Routes
| Route | Description |
|---|---|
| `/` | Chapter homepage |
| `/events/` | Upcoming & past events (List / Month Calendar + `.ics` export) |
| `/events/register/` | On-site event registration form & digital QR boarding pass |
| `/event.html?slug=...` | Event detail & permanent outcome/recap page |
| `/projects/` | Student-built project showcase |
| `/team/` | Leadership & community team directory |
| `/blog/` | Blog series & stories |
| `/resources/` | Student perks, learning links & freshness badges |
| `/certificates/` | Instant certificate claim portal |
| `/verify/` | Public credential verification |
| `/leaderboard/` | Community points & leaderboard |
| `/member-badge/` | Passcode-gated member pass studio |
| `/members/` | Member directory & `/u/:handle` public profiles |
| `/join/` | Onboarding & chapter links |
| `/easter-eggs/` & `/wheel/` | Launch-day hunt portal & live spin wheel |
| `/admin/` | Mission Control console (events, registrations, check-in, certificates, blog, projects, resources, team, member profiles, page/nav/menu visibility, RBAC access & settings) |
| `/privacy/` | Chapter privacy policy |

*(Any public page — as well as its top **Nav Bar** and **Menu** drawer links — can be toggled on/off live from **Mission Control → Page Visibility**.)*

## Repository Layout
```text
cloudflare-pages-site/   Static web app, assets, Mission Control (/admin/), sw.js, _headers, _redirects
  admin/                 Mission Control HTML shell
  assets/admin/          Mission Control console modules, editorial Light/Dark theme, Auth0 PKCE client
  assets/css/            Page stylesheets, site-nav.css, custom-select.css
  assets/js/             Public site scripts (config-loader, event-register, custom-select, page-visibility-guard, etc.)
  data/                  Static public profile JSON & certificate template defaults
supabase/
  migrations/            Ordered SQL schema & RLS migrations (source of truth)
  functions/             Supabase Edge Functions
  README.md              Database setup & migration guide
scripts/                 Reusable utilities (build_profiles.py, build_cert_fonts.py, cache_bust.js, git_push_helper.py, check_supabase_live.py, test_live_suite.py)
docs/                    AUTH0_SETUP.md, FEATURES.md, MEMBER_PASS_GUIDE.md, WORKFLOWS_AND_ARCHITECTURE.md
_src/                    Unminified reference copies of legacy stylesheets/scripts
worker.js                Cloudflare Worker for dynamic SVG OG images & bot meta injection
.github/                 CI workflow, PR template, and issue templates
```

## Documentation
- **Production Setup & Deployment:** [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)
- **System Architecture & Workflows:** [docs/WORKFLOWS_AND_ARCHITECTURE.md](docs/WORKFLOWS_AND_ARCHITECTURE.md)
- **Complete Feature Inventory:** [docs/FEATURES.md](docs/FEATURES.md)
- **Auth0 & Mission Control Setup:** [docs/AUTH0_SETUP.md](docs/AUTH0_SETUP.md)
- **Member Pass Pipeline:** [docs/MEMBER_PASS_GUIDE.md](docs/MEMBER_PASS_GUIDE.md)
- **Database & Migrations:** [supabase/README.md](supabase/README.md)
- **Contributing Guide:** [CONTRIBUTING.md](CONTRIBUTING.md)

## Quick Checks
```bash
# Cache-bust JS/CSS asset tags consistently across all HTML files
node scripts/cache_bust.js 20261221-1

# Syntax check site JS and worker
node --check worker.js
node --check cloudflare-pages-site/sw.js
```

## Security Notes
- `cloudflare-pages-site/config.js` contains only **public client values** (Supabase publishable key, Auth0 SPA domain & client ID). Never commit `service_role` keys, client secrets, `.env` files, `verified_responses.csv`, `build/`, or `supabase/.temp/`.
- All `public` tables enforce Row Level Security (RLS). Admin writes are gated by `has_perm(...)` / `is_owner()` / `is_admin()`.
- Auth0 JWT `sub` values are text strings (not UUIDs); always use `public.safe_auth_uid()` in SQL instead of raw `auth.uid()`.
