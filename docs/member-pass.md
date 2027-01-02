# Member Passes, Directory & Profiles

This guide covers the two student-facing identity features on **GDG on Campus SR University**:
1. **`/member-badge/`** — Passcode-gated Season badge generator.
2. **`/members/` & `/u/:handle`** — Public member directory and verifiable profile passes built offline from approved exports.

> **Do not confuse passcodes:** `/member-badge/` uses a private chapter unlock code stored outside `public_site_settings`. It is completely separate from Easter Egg #12 (**Chapter Search Code**, labeled "Chapter Passcode" inside `/easter-eggs/`).

## 1. Member Badge Generator (`/member-badge/`)
- Students enter an active chapter unlock code (validated client-side via SHA-256 as a UX gate; synced from Mission Control / local storage — never exposed via `public_site_settings`).
- Unlocks customization and high-resolution badge downloads.
- **Note on photo upload:** `/member-badge/index.html` still contains a client-side `#photo` upload input, unlike the curated-avatar policy used by `/u/:handle` passes below. If you want to enforce no-student-photos on `/member-badge/` as well, remove the `#photo` input and its matching script handler together and hide the page via Mission Control → Page Visibility until tested.

## 2. Member Directory (`/members/`) & Profile Passes (`/u/:handle`)

### Key Files
| Path | Purpose |
|---|---|
| `scripts/build-profiles.py` | Offline generator: approved CSV → static JSON under `cloudflare-pages-site/data/` + private `build/members_seed.sql` |
| `cloudflare-pages-site/profile.html` | Pass page served at `/u/:handle` (includes `noindex`) |
| `cloudflare-pages-site/assets/js/profile.js` | Dual static + live fetch, rendering, `exportCardPng()`, `exportAtsPdf()` |
| `cloudflare-pages-site/assets/css/profile.css` | Themes, 3D tilt, foil sheen, responsive layout & lanyard `@media print` |
| `cloudflare-pages-site/assets/js/qr-svg.js` | Offline SVG QR generator (no external dependency) |
| `cloudflare-pages-site/assets/avatars/avatar-01..30.svg` | 30 curated abstract avatars (no student photos published) |
| `cloudflare-pages-site/assets/admin/mc-profiles.js` | Mission Control *Member profiles* management tab |

### Onboarding a New Batch
1. Mark approved rows in your Google Sheet (`Approved = TRUE`) and export locally as `verified_responses.csv` (**never commit this CSV**).
2. Run:
   ```bash
   python scripts/build-profiles.py verified_responses.csv
   ```
   - Add `--dayfirst` for `DD/MM/YYYY` sheet dates.
   - Use `--map handle="Column Name"` if your form header differs.
   - Resolve any printed handle collisions in the sheet and re-run (colliding entries are held back rather than guessed).
3. Run the generated `build/members_seed.sql` in **Supabase → SQL Editor** (adds/updates/removes while preserving each member's `hidden` state; an empty export produces a safe no-op).
4. Commit and push only `cloudflare-pages-site/data/`. Cloudflare Pages redeploys immediately (`/data/*` and `/u/*` use `no-cache`).

### What Is Static vs Live
- **Static (from generated JSON):** name, masked roll number (`2403••••01` by default; override with `--roll-display full`), department, cohort, theme, bio, skills, links, and avatar (`avatar-01..30.svg` chosen from the sheet's `Avatar` column or deterministically from the handle).
- **Live (Supabase read-only RPC):** XP, level, workshop count, and verified credentials. If the RPC fails, the pass still renders cleanly without live stats.

### Managing Visibility in Mission Control
- **Member profiles tab** (*Certificates & passes → Member profiles*): shows each pass as **Live**, **Hidden** (hides pass & live stats immediately without a rebuild), **Not in database**, or **Not published**, with search, filters, copy link, CSV export, and remove actions.
- **Page Visibility:** toggle `/members/` and directory links live from Mission Control → Settings without redeploying.
- **Limitation:** hiding a pass takes effect immediately on `/u/:handle`, but its static JSON entry stays in search (`Ctrl+K`) until the next `build-profiles.py` run.
