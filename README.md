# GDG on Campus · SR University Website

Official web platform for **Google Developer Groups on Campus at SR University, Warangal** — hosted at [gdgsru.pages.dev](https://gdgsru.pages.dev).

## Stack
- **Frontend:** Static HTML5, CSS3, and ES6+ JavaScript under `cloudflare-pages-site/` (no bundler or build step required).
- **Backend:** Supabase (PostgreSQL, Row Level Security, Auth, Storage, Edge Functions).
- **Hosting:** Cloudflare Pages (`cloudflare-pages-site/` with `_headers` and `_redirects`) + optional Cloudflare Worker (`worker.js` via `wrangler.toml` for dynamic OG cards).

## Key Routes
| Route | Description |
|---|---|
| `/` | Chapter homepage |
| `/events/` | Upcoming & past events archive |
| `/events/register/` | Built-in event registration form & digital QR boarding pass (PNG export) |
| `/event.html?slug=...` | Individual event detail page with inline registration |
| `/team/` | Leadership & community team directory |
| `/blog/` | Blog series & stories |
| `/join/` | Onboarding & chapter links |
| `/certificates/` | Instant certificate claim portal |
| `/verify/` | Public credential verification |
| `/leaderboard/` | Community points & leaderboard |
| `/resources/` | Student perks & learning resources |
| `/admin/` | Mission Control organizer dashboard (events, registrations, check-in, certificates, content) |
| `/privacy/` | Chapter privacy policy |

*(Note: `/members/`, `/u/*`, `/profile`, and `/directory` are temporarily redirected to `/` in `cloudflare-pages-site/_redirects` until the member pass launch.)*

## Repository Layout
```text
cloudflare-pages-site/   Static web app, assets, Mission Control (/admin/), sw.js, _headers, _redirects
supabase/
  migrations/            Ordered SQL schema & RLS migrations (source of truth)
  functions/             Supabase Edge Functions (claim-certificate, fetch-blog-metadata, purge-expired-certificate-data)
  FULL_SUPABASE_SETUP.sql  Base bootstrap script for a brand-new project (see header for post-base migrations)
  SAMPLE_EVENT_SETUP.sql   Combined registration migration + upcoming sample workshop
scripts/                 Utility scripts (build_profiles.py, cache_bust.js, git_push_helper.py, check_supabase_live.py)
docs/MEMBER_PASS_GUIDE.md  Member Pass pipeline documentation
worker.js                Cloudflare Worker for dynamic SVG OG images & bot meta injection
.github/workflows/ci.yml Automated JS syntax, broken-link, security attr, and asset version checks
```

## Documentation
- **Production Setup & Supabase Configuration:** [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md)
- **System Architecture & Schema:** [ARCHITECTURE.md](ARCHITECTURE.md)
- **Member Pass Pipeline:** [docs/MEMBER_PASS_GUIDE.md](docs/MEMBER_PASS_GUIDE.md)

## Quick Checks
```bash
# Cache-bust JS/CSS asset tags consistently across all HTML files
node scripts/cache_bust.js 20261221-1

# Syntax check site JS and worker
node --check worker.js
node --check cloudflare-pages-site/sw.js
```

## Security Notes
- `cloudflare-pages-site/config.js` contains only the **public anon key**. Never commit `service_role` keys, `.env` files, `verified_responses.csv`, `build/`, or `supabase/.temp/`.
- All `public` tables use Row Level Security (RLS) with admin writes gated by `is_admin()` / `public.admin_users`.
