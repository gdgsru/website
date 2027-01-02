# GDG on Campus SR University — Website

The official web platform for **GDG on Campus SR University** (short form: **GDG on Campus SRU**), built as a zero-build static frontend on Cloudflare Pages backed by Supabase (PostgreSQL 17), Auth0, and Cloudflare Workers.

- **Live site:** https://gdgsru.pages.dev
- **Release:** `v2.0.0` (`package.json`) · asset tag `20270102-1`
- **Repository:** https://github.com/gdgsru/website
- **Contact:** gdg@sru.edu.in

## Brand Conventions

- **Formal name:** `GDG on Campus SR University`
- **Short name:** `GDG on Campus SRU`
- **Official contact:** `gdg@sru.edu.in` *(legacy alias `gdgoc@sru.edu.in` is automatically rewritten on the client)*
- **Taglines (intentional split):**
  - Public website: **`Build. Learn. Connect.`**
  - Locked CR80 member ID cards (`/id-portal/`): **`CONNECT • LEARN • GROW`**

## Stack at a Glance

| Layer | Technology |
|---|---|
| Frontend | Zero-build HTML5, CSS3, ES6+ JavaScript (`cloudflare-pages-site/` — 37 HTML, 74 non-vendor JS, 40 CSS) |
| Hosting & Edge | Cloudflare Pages (`_headers`, `_redirects`) + optional Cloudflare Worker (`worker.js` for dynamic SVG OG images) |
| Offline / PWA | Service Worker (`sw.js`, cache `gdg-sru-v177`, 56 precached core shells) + `manifest.webmanifest` |
| Backend | Supabase — PostgreSQL 17, Row Level Security (RLS), Storage, Realtime, and 3 Edge Functions |
| Organizer Auth | Auth0 SPA (OAuth 2.0 + PKCE) linked via Supabase Third-Party Auth |
| CI | GitHub Actions (`.github/workflows/ci.yml`) — JS/Python syntax, links, `?v=`, SW shells, inline scripts, manifest, `_headers` |

## Directory Map

```text
.
├── cloudflare-pages-site/   # Deployable static site (Cloudflare Pages output root)
│   ├── assets/              # Shared CSS (12 page-*.css + site-*), JS, fonts, avatars, icons, team art
│   ├── admin/               # Mission Control organizer portal (noindex, Auth0)
│   ├── brand-portal/        # 10 chapter brand & document tools (noindex)
│   ├── id-portal/           # 5-theme CR80 ID Card Studio (noindex)
│   ├── studio/              # Unified Organizer Studio shell (noindex)
│   ├── events/, team/, blog/, projects/, resources/, leaderboard/,
│   │   certificates/, verify/, join/, members/, member-badge/,
│   │   easter-eggs/, wheel/, privacy/
│   ├── config.js            # Public client config & runtime defaults
│   ├── sw.js                # Service Worker (gdg-sru-v177)
│   ├── _headers             # Security & caching headers
│   └── _redirects           # Clean URLs & SPA-style rewrites
├── supabase/                # Database schema snapshot, 39 migrations & 3 Edge Functions
├── scripts/                 # Offline generators & verification helpers (Python / Node / PowerShell)
├── docs/                    # Architecture, features, deployment, Auth0 & member pass guides
├── worker.js                # Optional Cloudflare Worker for /api/og/* SVG cards & bot meta tags
└── wrangler.toml            # Cloudflare Worker configuration
```

## Documentation Index

Each topic has one canonical document — follow the links below instead of duplicating details:

| Document | Covers |
|---|---|
| [docs/architecture.md](docs/architecture.md) | System diagram, edge/header layer, CSS architecture, Service Worker & sequence flows |
| [docs/features.md](docs/features.md) | Every public feature, interactive Easter egg, wheel, Mission Control & studio tool |
| [docs/deployment.md](docs/deployment.md) | End-to-end setup & deploy runbook (Supabase, Storage, Edge Functions, Cloudflare Pages) |
| [docs/auth0.md](docs/auth0.md) | Auth0 SPA setup, Post-Login Action & Supabase Third-Party Auth wiring |
| [docs/member-pass.md](docs/member-pass.md) | `/member-badge/` passcode gate, `/members/` directory, `/u/:handle` passes & `build-profiles.py` |
| [supabase/README.md](supabase/README.md) | Database folder map, high-level Auth0/RLS rules & certificate lineage |
| [supabase/migrations.md](supabase/migrations.md) | Reconciliation of tracked `schema_migrations` vs repo SQL files & safe change workflow |
| [docs/maintainers.md](docs/maintainers.md) | Concise maintainer & AI coding invariants |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Branch/PR workflow, asset versioning, UI standards & local CI checks |
