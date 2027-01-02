# Features & User Workflows

Complete catalog of what students, visitors, and organizers can do across **GDG on Campus SR University** (`https://gdgsru.pages.dev`). For architecture diagrams see [architecture.md](architecture.md); for member passes and profiles see [member-pass.md](member-pass.md).

## Global Experience (Every Public Page)
- **Navigation chrome:** Sticky top bar (`Home`, `Events`, `Team`, `Blog`, `Certificates`, `Join` pill, and `Menu` drawer), optional live announcement bar controlled from Mission Control, and Light/Dark theme toggle (`gdg-theme`).
- **Command Palette (`Ctrl+K` / `Cmd+K`):** Keyboard-first search across pages, events, team members, blog posts, published member handles, and quick actions (plus triggers for hidden search-based Easter eggs).
- **Offline resilience:** Core public shells work offline or on flaky campus Wi-Fi via the Service Worker (`sw.js`).
- **Dynamic visibility:** Organizers can hide or gate individual pages/nav links live without redeploying (`public_site_settings.page_visibility`).

## Public Pages

### Home (`/`)
- Branded hero (`Build. Learn. Connect.`), announcement bar, and quick CTAs.
- Next upcoming event preview sourced live from Supabase.
- **3D clothbound Blog Series books** synced directly to the series featured in Mission Control (`home_blog_series`).
- **4 Track cards** (`Cloud`, `AI / ML`, `Web / Mobile`, `Open Source`), editable via `home_tracks`.
- Live chapter links and footer with `gdg@sru.edu.in`.

### Events (`/events/`, `/event.html`, `/events/register/`)
- Switchable list and calendar views with category filtering and event tier tags.
- Dedicated event detail pages (`/events/:slug`) showing speaker, venue, agenda, RSVP link, and recap details when available.
- Native registration flow (`/events/register/`) supporting event-specific custom questions (text, textarea, custom select, checkbox) and waitlist fallback.
- Issues a downloadable **`1280×520` QR boarding pass** cached locally per event (`gdg_reg_pass_v1_<eventId>`).

### Team (`/team/`)
- Chapter Leadership, Faculty Advisor, and department sections (`Exec`, `Board`, `Tech`, `Ops`, `Research`, `Outreach`, `Design`) with interactive radar/department navigation.
- Uniform fluted-glass portrait pass cards (`3 : 3.92` aspect ratio) with rotated Google color palettes, `LEAD`/`CORE`/`ADV` ribbons, subtle tilt, and flip-to-back bios & social links.
- Cached locally (`gdg_team_cache_v1`) for fast repeat loads.

### Blog (`/blog/`, `/post.html`)
- Series-first layout (`Build in Public`, `Cloud & AI Labs`, and organizer-added series) matching the featured selection on `/`.
- Native Markdown reader (`/blog/read/:slug`) with reading time, formatted code blocks, and external metadata preview support.

### Resources (`/resources/`)
- Two tabs: **Free Resources** and **GDG on Campus SRU Library**, rendered as Spotlight cards with freshness pills.
- Students can report broken links directly to Mission Control (`resource_link_reports`).

### Projects (`/projects/`)
- Chapter project showcase using Spotlight cards with a single-row filter bar.

### Certificates (`/certificates/`) & Verification (`/verify/`)
- Students look up eligible events, enter attendance details, and claim certificates generated via the `claim-certificate` Edge Function using deterministic attendance-based credential IDs.
- Certificates render inside a sandboxed preview frame with high-resolution PNG/PDF export powered by `assets/data/certificate-default-template.html` and cleaned bundled fonts (`assets/fonts/cert/clean/`).
- Anyone can verify a credential via `/verify/:code`.

### Leaderboard (`/leaderboard/`)
- Toggleable live via `leaderboard_enabled` in Mission Control.
- Shows top-contributor podium, ranked table, leagues, and verified community points.

### Join (`/join/`), Members (`/members/`), Member Badge (`/member-badge/`) & Privacy (`/privacy/`)
- `/join/` displays chapter links synced from Mission Control (`GDG Chapter Page`, `LinkedIn`, `Discord`, `Instagram`, `X`, `GitHub`) and official contact `gdg@sru.edu.in`.
- Member directory, `/u/:handle` passes, and `/member-badge/` are documented in full in [member-pass.md](member-pass.md).
- `/privacy/` documents retention rules, roll masking, and contact details.

## Easter Egg Hunt (All 12 Secrets), Console CLI & Prize Wheel

`/easter-eggs/` tracks progress across **12 interactive secrets**:

| # | Secret | How to Trigger | Points |
|---|---|---|---|
| 1 | Confetti Rave | 4-way horizontal wiggle | 20 pts |
| 2 | Google Gravity | Hold the hero title | 30 pts |
| 3 | 8-Bit Mario Coin | Triple-tap the chapter logo | 15 pts |
| 4 | Root Hacker Terminal | Triple-tap the footer copyright | 35 pts |
| 5 | Bugdroid Runner | Find the secret game in the clouds | 30 pts |
| 6 | Google 4-Color Synth | Tap the 4 Google dots in order | 20 pts |
| 7 | Do a Barrel Roll | Search `"barrel roll"` or press `R` | 25 pts |
| 8 | Gemini AI Roast | Hold the glowing spark in the hero | 20 pts |
| 9 | Speed Tap Combo | Rapidly tap `"Join"` 5 times | 15 pts |
| 10 | CRT TV Power-Down | Type `"crt"` or triple-tap Menu | 20 pts |
| 11 | 404 Dino Discovery | Find the secret Dino on `/404.html` | 15 pts |
| 12 | Chapter Search Code *(in-app label: "Chapter Passcode")* | Type `"sru"` or `"gdg"` in search *(Easter egg only — unrelated to `/member-badge/` unlock codes)* | 10 pts |

- **Developer Console CLI (`window.gdg.*`):** Open DevTools Console to see the chapter banner and run `gdg.help()`, `gdg.search()`, `gdg.confetti()`, `gdg.matrix()`, `gdg.events()`, `gdg.join()`, or `gdg.discord()`. Built-in Web Audio synthesis plays the 8-bit `C5–E5–G5–C6` chime with no audio files.
- **Konami listener:** Present in code but disabled (`KONAMI_ENABLED = false`).
- **Live Prize Wheel (`/wheel/`):** Subscribes to Supabase Realtime (`easter_egg_wheel_state`). When an organizer stops the spin from Mission Control, all connected screens decelerate for 6 full turns (`4200ms`) onto the winning number and prize.

## Organizer & Studio Portals *(Noindex, Excluded from SW)*

### Mission Control (`/admin/`)
- Protected by Auth0 Third-Party Auth + email whitelist (see [auth0.md](auth0.md)).
- Includes its own Light/Dark theme (`mc_admin_theme`), admin `Ctrl+K` quick-search, and unsaved-changes prompts on slide-over drawers.
- Core management areas:
  - **Events & Registrations:** Create/edit events, custom questions, waitlists, attendance rosters, and boarding pass lookups.
  - **Team:** Manage leadership, departments, portraits, bios, socials, and order.
  - **Blog & Series:** Manage Markdown posts, metadata fetch, and which series appear on `/`.
  - **Resources & Projects:** Curate links, monitor broken-link reports, and manage project showcase entries.
  - **Certificates & Member Profiles:** Configure event certificate templates/signatories, manage retention, and monitor/hide member passes.
  - **Leaderboard & Community Points:** Manage point rules and verified awards.
  - **Easter Egg Hunt Console:** 4 sub-tabs (`Console`, `Players`, `Prizes`, `Setup`) powering `/easter-eggs/` and `/wheel/`.
  - **Settings & Access:** Announcement bar, tracks, socials, `discord_preview`, `page_visibility`, `studio_tools`, and whitelist access management.

### Organizer Studio (`/studio/`)
- Unified shell embedding the chapter's internal design & identity tools (controlled via `studio_tools`).

### Brand Portal (`/brand-portal/` — 10 Tools)
`index.html`, `brand.html`, `badges.html`, `editor.html`, `letterhead.html`, `library.html`, `naming.html`, `poster.html`, `signature.html`, `templates.html` — chapter-branded letterhead, posters, email signatures, badges, naming rules, asset library, and templates with private asset storage in `brand-portal-assets`.

### ID Card Studio (`/id-portal/`)
- Generates official **CR80** front/back member ID cards stored privately in Supabase (`id_cards` + `id-card-assets`).
- Supports **5 themes** (*GDG on Campus*, *Google*, *Classic*, *Minimal*, *Terminal*), quick-fill from the Team Directory, draft auto-restore, and PNG / CR80 print PDF export.
- Permanently locks the official header (`Google Developer Group · On Campus • SR University`) and footer (**`CONNECT • LEARN • GROW`**).
