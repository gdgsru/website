# System Architecture & Technical Specification

**Target:** GDG on Campus SR University Web Platform (`gdgsru.pages.dev`)  
**Architecture:** Zero-Build JAMstack (Cloudflare Pages + Worker) + Supabase BaaS + Auth0 Third-Party Auth + Client-Side Certificate Engine

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart TD
    User["Public Visitors / Students"] -->|"HTTP GET"| CDN["Cloudflare Pages (cloudflare-pages-site/)"]
    Bot["Link Crawlers"] -->|"GET /verify, /u/*"| Worker["Cloudflare Worker (worker.js)"]
    Admin["Organizers & Team Members"] -->|"Auth0 PKCE (OAuth 2.0)"| MC["Mission Control (/admin/)"]

    subgraph Static Frontend
        CDN --> Home["Homepage (/)"]
        CDN --> Events["Events (/events/ & /events/register/)"]
        CDN --> Projects["Projects (/projects/)"]
        CDN --> Team["Team (/team/)"]
        CDN --> Blog["Blog (/blog/)"]
        CDN --> Perks["Resources (/resources/)"]
        CDN --> Members["Members (/members/ & /u/:handle)"]
        CDN --> Cert["Certificates (/certificates/ & /verify/)"]
        CDN --> LB["Leaderboard (/leaderboard/)"]
        CDN --> Hunt["Easter Eggs & Wheel (/easter-eggs/, /wheel/)"]
        CDN --> Portals["Private Studios (/studio/, /brand-portal/, /id-portal/)"]
    end

    subgraph Auth & Backend
        Auth0["Auth0 Tenant (PKCE + Post-Login role claim)"]
        DB[("Supabase PostgreSQL 17 + RLS")]
        Storage["Storage Buckets (3 public, 3 private RBAC-gated)"]
        Edge["Edge Functions (claim-certificate v15, fetch-blog-metadata v7, purge-expired-certificate-data v2)"]
    end

    Home & Events & Projects & Team & Blog & Perks & Members & LB -->|"Public SELECT (views & RPCs)"| DB
    Cert -->|"RPC + Edge Function"| Edge
    Edge --> DB
    Verify -->|"SELECT public_certificate_verification"| DB
    MC -->|"OIDC Login"| Auth0
    Auth0 -->|"JWT (role: authenticated)"| DB
    MC -->|"RBAC-gated CRUD (has_perm / is_owner)"| DB
    MC -->|"Asset Uploads"| Storage
```

---

## 2. Core Database Schema & Entity Relationships

```mermaid
erDiagram
    ADMIN_WHITELIST_EMAILS {
        text email PK
        boolean is_owner
        jsonb permissions
        text note
    }

    ADMIN_USERS {
        uuid user_id PK
        text email
        text auth_subject
        boolean is_owner
        jsonb permissions
        timestamptz created_at
    }

    SITE_SETTINGS {
        text key PK
        jsonb value
        timestamptz updated_at
        uuid updated_by
    }

    EVENTS {
        uuid id PK
        text title
        text slug UK
        text category
        text event_tier
        text event_mode
        text status
        timestamptz start_at
        timestamptz end_at
        boolean pinned_next_session
        boolean registration_enabled
        integer max_capacity
        jsonb custom_questions
    }

    EVENT_REGISTRATIONS {
        uuid id PK
        uuid event_id FK
        text full_name
        text email
        text pass_code UK
        text status
        jsonb answers
        timestamptz checked_in_at
    }

    PROJECTS {
        uuid id PK
        uuid event_id FK
        text title
        text slug UK
        text[] tech_stack
        text demo_url
        text repo_url
        text cover_url
        text accent_color
        boolean featured
        text status
    }

    ATTENDANCE_RECORDS {
        uuid id PK
        uuid event_id FK
        text student_name
        text student_identifier
        timestamptz verified_at
    }

    CERTIFICATES {
        uuid id PK
        uuid event_id FK
        text credential_id UK
        text student_name
        jsonb fields
        timestamptz issued_at
        text status
    }

    CERTIFICATE_CONFIGS {
        uuid event_id PK, FK
        jsonb fields
        text template_html
        timestamptz updated_at
    }

    TEAM_MEMBERS {
        uuid id PK
        text name
        text role
        text department
        text status
        integer leadership_order
        text photo_url
        jsonb social_links
    }

    BLOG_SERIES {
        uuid id PK
        text title
        text slug UK
        text color
        text status
        integer sort_order
    }

    BLOG_ENTRIES {
        uuid id PK
        uuid series_id FK
        text title
        text slug UK
        text author
        text external_url
        text status
    }

    EVENTS ||--o{ EVENT_REGISTRATIONS : "registers"
    EVENTS ||--o{ PROJECTS : "showcases"
    EVENTS ||--o{ ATTENDANCE_RECORDS : "records"
    EVENTS ||--o{ CERTIFICATES : "issues"
    EVENTS ||--o| CERTIFICATE_CONFIGS : "configures"
    BLOG_SERIES ||--o{ BLOG_ENTRIES : "contains"
```

---

## 3. Authentication, RBAC & Row Level Security

1. **Auth0 Third-Party Auth (PKCE):**
   - Mission Control (`/admin/`) signs in via Auth0 SPA (`assets/admin/mc-auth0.js`) with a Post-Login Action setting `role: 'authenticated'`.
   - Because Auth0 `sub` values are text (e.g. `google-oauth2|...`) rather than UUIDs, **all SQL triggers, policies, and RPCs use `public.safe_auth_uid()`** instead of raw `auth.uid()` (migration `20261221170000_fix_auth0_uuid_triggers.sql`).
2. **Whitelist & Granular RBAC:**
   - Access is restricted to emails present in `public.admin_whitelist_emails` and linked in `public.admin_users`.
   - Per-section permissions are enforced by `public.has_perm('<section>')` (fail-closed on null/blank) and `public.is_owner()`; `private.is_admin()` delegates to `public.is_admin()`.
   - Shared `assets/shared/gdg-auth-core.js` (`GDGAuthCore`) gates `/admin/`, `/studio/`, `/brand-portal/`, and `/id-portal/` (with `site_settings.studio_tools` feature flags).
   - **Never call admin check functions in `anon` read policies.**
   - **Storage Buckets (6 total):** Public `site-assets` (5 MB), `event-banners` (2 MB), `resource-files` (50 MB); Private `certificate-logos` (1 MB, `has_perm('certificates')`), `brand-portal-assets` (50 MB, `brand_portal` / `brand_portal_manage`), `id-card-assets` (15 MB, `id_studio`).
3. **Public Views (Allowlisted Columns/Keys Only):**
   - `public_site_settings`: Strictly allowlists public keys (`social_links`, `contact_email`, `secondary_contact_email`, `community_intro`, `homepage_copy`, `brand_logo_url`, `announcement_bar`, `event_categories`, `member_profile_overrides`, `page_visibility`, `leaderboard_enabled`, `home_tracks`, `events_placeholder`, `team_page`, `home_blog_series`, `studio_tools`). Private keys like `member_badge_passcodes` are **never** exposed.
   - `public_event_list`, `public_projects`, `public_team_list`, `public_blog_series`, `public_blog_list`, `public_resource_list` (includes `review_status`, `last_verified_at`, `updated_at`), `public_certificate_verification`.
   - `public.id_cards` backs `/id-portal/` (`id_studio` RBAC, locked permanent GDG on Campus SR University branding).
   - `private.certificate_secret` has RLS enabled with no public policies.
   - Easter Egg Wheel uses `get_easter_egg_wheel_numbers()` RPC instead of exposing `easter_egg_participants` rows/PII.

---

## 4. Shared Frontend Architecture

- **CSS Deduplication:** Common styles live in `assets/css/site-base.css` and `assets/css/site-shared-pages.css` (precached by `sw.js` `gdg-sru-v176`, `56` core shells / `~2.37 MB`; excludes `/admin/`, `/studio/`, `/brand-portal/`, `/id-portal/`, `/api/`), followed by trimmed `page-*.css` files (`12`), `site-nav.css` (unified `1280px` fluid grid, full-bleed `.page-intro` bands, button/pill tokens), and `custom-select.css`.
- **Card Systems (`assets/js/card-system.js`):**
  - `GDG16.perk()` — interactive **Spotlight card** used on `/resources/` (Free Resources & Library), `/projects/`, and Event Outcome linked builds.
  - Hybrid `.bs-spot` series card (`config-loader.js`) — geometric blog identity framed in a Spotlight beam stage, synced across `/` and `/blog/`.
- **Mission Control Lazy Loading (`/admin/`):**
  - Public `page-*.css` sheets are **not** loaded upfront on `/admin/` (Overview loads 0 public page stylesheets). `site-base.css` and preview CSS are injected lazily only when opening an Editor Studio.
- **Page / Nav / Menu Visibility (`page-visibility-guard.js` + `config-loader.js`):**
  - Reads `public_site_settings.page_visibility` with 3 independent toggles per page (`Public`, `Nav Bar`, `Menu`). Hidden pages display a notice and inject `<meta name="robots" content="noindex,nofollow">`.

---

## 5. Certificate Generation Lifecycle

```mermaid
sequenceDiagram
    autonumber
    actor Attendee as Student / Attendee
    participant Portal as /certificates/ Portal
    participant DB as Supabase PostgreSQL
    participant Engine as GDGCert Engine (Browser)

    Attendee->>Portal: Opens /certificates/
    Portal->>DB: rpc('list_certificate_events')
    DB-->>Portal: Events with certificates enabled
    Attendee->>Portal: Selects event & enters name/identifier
    Portal->>DB: Verifies attendance roster (Edge Function / RPC)
    alt Not Found
        DB-->>Portal: Record not found
        Portal-->>Attendee: Shows clear status message
    else Verified Attendee
        DB-->>Portal: Confirmed attendance + certificate_configs
        Portal->>Engine: GDGCert.buildDocument(template, context)
        Engine->>Engine: Injects placeholders, QR code, signatures & strict CSP
        Engine-->>Portal: Live preview iframe + PNG / PDF / Copy export
    end
```
