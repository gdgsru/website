# Contributing to GDG on Campus SR University

Thanks for contributing to the **GDG on Campus SRU** web platform!

## Branch & PR Workflow
1. Branch from `main` using a short descriptive name (`feat/...`, `fix/...`, `docs/...`).
2. Keep changes focused within `cloudflare-pages-site/`, `supabase/migrations/`, `docs/`, `scripts/`, or `worker.js`.
3. Never commit secrets, `.env` files, zip archives, raw student CSV exports, handwritten signatures, or scratch screenshots.
4. Open a pull request against `main` using the repository PR template checklist.

## Engineering Conventions
- **Asset Cache-Busting:** Every HTML reference to the same stylesheet or script must use the exact same `?v=...` query string. You can check or update versions with `scripts/cache-bust.js`.
- **Service Worker:** When modifying core public JS/CSS or adding a new shell route, bump `CACHE_NAME` in `cloudflare-pages-site/sw.js` (currently `gdg-sru-v176`). Do not precache private portals.
- **Database Changes:** Follow the safe migration procedure in [supabase/migrations.md](supabase/migrations.md) — add a new idempotent `YYYYMMDDHHMMSS_description.sql` file with `set search_path = ''`, and always use `public.safe_auth_uid()` for Auth0 compatibility.
- **Links & Security:** Add `rel="noopener"` to every external `<a target="_blank">` link.
- **UI & Accessibility:** Verify changes in both **Light** and **Dark** themes and at mobile width (`390px`). Use the shared `custom-select.css` / `custom-select.js` dropdown instead of unstyled native `<select>` elements.
- **Docs:** Update the single canonical doc that owns the area you changed (see the index in [README.md](README.md)) instead of duplicating information across files.

## Local Checks (Mirrors `.github/workflows/ci.yml`)

Run these checks before pushing:

```bash
# 1. JS syntax check (non-vendor site files, worker, cache-bust helper)
find cloudflare-pages-site -type f -name '*.js' ! -path '*/vendor/*' -print0 | xargs -0 -n1 node --check
node --check worker.js
node --check scripts/cache-bust.js

# 2. Python script syntax check
python3 -m py_compile scripts/*.py
```

On Windows PowerShell 5.1:

```powershell
Get-ChildItem cloudflare-pages-site -Recurse -Filter *.js |
  Where-Object { $_.FullName -notmatch '\\vendor\\' } |
  ForEach-Object { node --check $_.FullName }
node --check worker.js
node --check scripts/cache-bust.js
```

GitHub Actions (`Site CI Checks`) additionally verifies:
- All internal HTML `href`/`src` targets exist on disk.
- Every `target="_blank"` link includes `rel="noopener"`.
- Consistent `?v=` query strings across all HTML files.
- All `sw.js` `CORE_SHELLS` entries exist and exclude private portals.
- Inline `<script>` syntax in portal/studio HTML files.
- Valid `manifest.webmanifest` JSON and clean `_headers`.
