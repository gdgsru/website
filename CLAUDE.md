# Maintainer & AI Context Card

Short list of non-negotiable invariants for working in `gdgsru/website`. For full explanations, follow the linked canonical docs instead of restating them here.

## Brand & Naming
- Use **GDG on Campus SR University** (formal) or **GDG on Campus SRU** (short).
- Official contact email: **`gdg@sru.edu.in`**. Leave `config.js` `secondaryContactEmail` untouched unless asked.
- Tagline split: **`Build. Learn. Connect.`** on the public site; **`CONNECT • LEARN • GROW`** is permanently locked on CR80 ID cards (`/id-portal/`).

## Hard Technical Invariants
1. **Zero-build static site:** All deployable code lives under `cloudflare-pages-site/`. Do not introduce a bundler or build step.
2. **Never run `supabase/full-setup.sql` on live:** It is a fresh-project bootstrap snapshot only. Always check [supabase/migrations.md](supabase/migrations.md) and `supabase/live-schema-reference.sql` before touching the schema.
3. **Auth0 `sub` is text, not UUID:** Never use raw `auth.uid()` in SQL triggers, functions, or policies — use `public.safe_auth_uid()`. Validate UUID format before writing `created_by` / `updated_by` from the client.
4. **Preserve certificate RPC lineage:** Live `claim_certificate`, `list_certificate_events`, and `verify_certificate` derive from `supabase/migrations/20261024100000_consolidate_certificate_claims.sql`. Never alter `private.norm_name`, `private.norm_roll`, `private.attendee_key`, or `private.credential_for_key`.
5. **Private portals stay out of `sw.js`:** Never add `/admin/`, `/studio/`, `/brand-portal/`, or `/id-portal/` to `CORE_SHELLS` (enforced by CI).
6. **Cache-busting & SW:** All HTML references to the same CSS/JS file under `/assets/` (and portal asset folders) must share an identical `?v=` query string. Bump `CACHE_NAME` in `cloudflare-pages-site/sw.js` when updating core public shells or shared assets.
7. **Preserved visual assets:** Do not remove or alter the startup intro animation, master certificate template artwork (`assets/data/certificate-default-template.html`), or locked CR80 ID card header/footer chrome.
8. **No secrets or PII in Git:** Never commit `.env` files, service-role keys, Auth0 client secrets, handwritten signature PNGs (`narayan-bora.png`, `dr-bhattacharyya.png`), or raw student CSV exports (`verified_responses.csv`).
9. **Public repo awareness:** This repository is public. Keep internal security backlogs and granular admin RPC/policy internals in private maintainer notes only.

## Where Everything Lives
- System design & flows → [docs/architecture.md](docs/architecture.md)
- Features & tools → [docs/features.md](docs/features.md)
- Deployment → [docs/deployment.md](docs/deployment.md)
- Auth0 setup → [docs/auth0.md](docs/auth0.md)
- Member passes & directory → [docs/member-pass.md](docs/member-pass.md)
- Database & migrations → [supabase/README.md](supabase/README.md) · [supabase/migrations.md](supabase/migrations.md)
- Contribution rules & CI checks → [CONTRIBUTING.md](CONTRIBUTING.md)
