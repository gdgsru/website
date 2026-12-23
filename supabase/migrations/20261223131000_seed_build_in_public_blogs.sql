-- ============================================================================
-- Seed / Publish Full Native Articles for the "Build in Public" Series
-- Run in Supabase Dashboard -> SQL Editor (AFTER 20261223130000_native_blog_posts.sql)
-- Idempotent: safely updates existing seeded rows with full native Markdown bodies.
-- ============================================================================

begin;

insert into public.blog_entries (
  id, series_id, slug, title, author, description, category,
  external_url, reading_time_min, published_at, status, featured, sort_order, body_md
)
values
  (
    '22222222-2222-2222-2222-222222222201',
    '11111111-1111-1111-1111-111111111101',
    'architecting-gdg-sru',
    'Architecting GDG SRU: From Zero to Cloudflare & Supabase',
    'Narayan Bora',
    'How we designed the modern platform, real-time leaderboard, and service worker shell.',
    'Architecture',
    'https://github.com/gdgsru',
    6,
    '2026-12-01T10:00:00Z',
    'published',
    true,
    1,
    $gdgmd$Running a university developer chapter means handling sharp bursts of traffic. Most days a handful of students browse past workshops or learning links; on launch day or hackathon morning, hundreds of students open the site at the exact same second on shaky lecture-hall Wi-Fi to RSVP, pull up a QR boarding pass, or claim a certificate.

We wanted a stack that stays fast under spikes, costs next to nothing to run, and lets student organizers update content without touching Git or begging someone to redeploy. Here is the exact architecture behind `gdgsru.pages.dev`.

## Why Static Pages + Supabase?

Instead of maintaining a 24/7 application server, we split the platform cleanly into two halves:

- **Static edge delivery on Cloudflare Pages** (`cloudflare-pages-site/`): Every public route ships as plain HTML, CSS, and vanilla JavaScript with strict security headers in `_headers` and clean URL rewrites in `_redirects`.
- **Managed Postgres & APIs on Supabase**: All dynamic chapter state—events, registrations, certificates, blog posts, projects, resource links, and leaderboard scores—lives in Postgres protected by Row-Level Security (RLS).

> If Supabase is briefly slow or campus Wi-Fi drops, static page shells still load immediately from the edge and service worker cache.

## Public Views Over Raw Tables

Public visitors never query admin tables directly. Instead, every public screen reads from a dedicated read-only view declared with `security_invoker = true`:

- `public_event_list` — published events, seat limits, prerequisites, and outcome recaps
- `public_blog_list` — published series stories and native Markdown articles
- `public_team_list` — leadership, advisors, and department cards
- `public_resource_list` — student perks with freshness labels
- `public_projects` — student showcase builds linked back to their events
- `public_main_leaderboard` — names, points, and ranks only (never emails or roll numbers)

```sql
create or replace view public.public_blog_list with (security_invoker = true) as
  select
    id, title, author, description, image_url, category,
    external_url, series_id, featured, sort_order, created_at,
    slug, body_md, reading_time_min, published_at
  from public.blog_entries
  where status = 'published';
```

## Concurrency-Safe Event Registrations

One subtle bug in naive RSVP forms is overbooking: two students hit Submit on the last seat at the same moment and both get a ticket. Our `register_for_event` Postgres RPC locks the event row inside the transaction using `FOR UPDATE`, verifies capacity, checks duplicate emails and roll numbers, and returns a generic `ALREADY_REGISTERED` failure without ever leaking another attendee's name, roll number, or ticket code.

When an event hits capacity, students can join the **waitlist** via `join_event_waitlist` instead of hitting a dead end.

## Mission Control: Auth0 + Per-User Checkboxes

Chapter leads shouldn't share one master password. Mission Control (`/admin/`) uses **Auth0** integrated with Supabase Third-Party Auth so each organizer signs in with their own verified email.

Authorization happens inside Postgres via `public.has_perm(p_perm)`—not by hiding buttons in the browser. A check-in volunteer can get **Registrations** and **Attendance** only, a content lead can get **Blog**, **Projects**, and **Resources**, and only Owners can manage **Access & Roles**.

## A Quick Note on How We Built It

This platform was built transparently with heavy AI collaboration (Antigravity, Gemini, Claude, and ChatGPT) across architecture, migrations, UI, and audits—with sole human direction, review, testing, and final decisions by **Narayan Bora**.

## What We'd Improve Next

Moving our blog natively onto `/blog/post.html` was a big step away from bouncing readers off-site. Next up on the roadmap: tightening Content Security Policy headers further, automated smoke tests in CI, and richer post-event outcome pages for every completed workshop.

If you're a student at SR University and want to contribute—writing code, docs, or your first story—check out the [GitHub org](https://github.com/gdgsru) or tap **Write a Blog** on the Blog page.$gdgmd$
  ),
  (
    '22222222-2222-2222-2222-222222222202',
    '11111111-1111-1111-1111-111111111101',
    'dynamic-certificate-studio-engine',
    'Designing the Dynamic Certificate Studio Engine',
    'Tech Team',
    'Generating verified certificates on-the-fly with HTML5 Canvas and QR validation.',
    'Design Systems',
    'https://gdgsru.pages.dev/certificates/',
    5,
    '2026-12-08T10:00:00Z',
    'published',
    false,
    2,
    $gdgmd$After a 120-student workshop, organizers used to spend an entire weekend generating PNG certificates in a design tool, uploading them one by one to Google Drive, and fixing misspelled names over DM for the next two weeks.

We replaced that entire manual pipeline with an **on-demand certificate engine** (`assets/js/cert-engine.js`) that runs right inside the attendee's browser. Nothing is pre-rendered, and no static certificate image files are stored on our servers.

## The Core Idea: Deterministic On-Demand Rendering

Every certificate is simply a pure function:

```text
(template HTML + event details + verified attendee record) -> certificate
```

When a student visits `/certificates/` and submits their name plus roll number or email:

1. The browser calls our `claim-certificate` Supabase Edge Function, which checks the confirmed attendance roster published by organizers.
2. If verified, it returns the attendee's exact name, event title, event date, and unique credential ID.
3. `cert-engine.js` loads the master template (`certificate-default-template.html`), substitutes placeholders, sanitizes the HTML, and mounts it inside a **sandboxed iframe**.
4. From that preview, the student can download a high-resolution **PNG**, print/save a **PDF**, copy the verification URL, or click **Add to LinkedIn Profile** with the credential pre-filled.

> Fix a typo in the attendance roster once, and the attendee gets a corrected certificate immediately on their next click—zero re-uploads required.

## Treating Templates as Untrusted Input

Because Mission Control lets authorized organizers preview and customize HTML certificate templates, our engine treats every template as untrusted text and runs a three-layer safety pipeline:

- **Escaped substitution**: Simple `{{key}}` placeholders HTML-escape every value. URL fields like `logo_url` run through an explicit allowlist allowing only `https://`, `http://`, `blob:`, or `data:image/`.
- **Allowlist sanitizer**: Before mounting, the output passes through a DOM sanitizer that strips scripts, inline event handlers, forms, and nested iframes.
- **Sandboxed preview**: The rendered document lives inside a sandboxed `<iframe>` with its own restrictive Content Security Policy.

```js
const okUrl = (u) => {
  const t = String(u || '').trim();
  if (!t) return false;
  if (t.startsWith('#')) return true;
  if (t.startsWith('blob:') || t.startsWith('data:image/')) return true;
  return /^https?:\/\/[^\s"'<>]+$/i.test(t);
};
```

## Self-Hosted Fonts That Don't Flake Out

Nothing ruins a freshly downloaded certificate faster than a web font failing to load and silently falling back to Times New Roman inside canvas export.

We self-host the certificate font files via `/assets/fonts/cert-fonts.css` and embed them cleanly during rendering so downloads look identical on Chrome, Edge, mobile Safari, and slow campus networks.

## Public Verification & LinkedIn Integration

Every credential carries a unique ID pointing to `/verify/?code=<CREDENTIAL_ID>`. Anyone—recruiters, faculty, or peers—can confirm whether a certificate is **active & authentic** or **revoked**, and students get a one-click **Add to LinkedIn Profile** button that pre-populates the organization name, issue date, credential ID, and verification link.

## Lessons Learned

- **One shared renderer eliminates drift.** Both the public `/certificates/` page and the Mission Control live preview call `window.GDGCert.buildDocument()`, so what organizers preview is pixel-for-pixel what students download.
- **Clear status expectations reduce DMs.** Adding a 4-step status guide (*Check in → Roster published → Claim → Share & verify*) and a *Not finding my certificate?* checklist right under the claim form saves organizers dozens of repetitive messages after every session.$gdgmd$
  ),
  (
    '22222222-2222-2222-2222-222222222203',
    '11111111-1111-1111-1111-111111111101',
    'offline-first-pwa-campus-wifi',
    'Offline-First PWA on Campus Wi-Fi',
    'Shivank',
    'Caching core shells and assets so attendees never lose access during workshops.',
    'Web Performance',
    'https://gdgsru.pages.dev/',
    5,
    '2026-12-15T10:00:00Z',
    'published',
    false,
    3,
    $gdgmd$Every campus developer club learns this lesson the hard way: the website feels blazing fast in your dorm room, and then **120 students walk into a seminar hall** and everyone opens their QR check-in pass at the exact same moment. The Wi-Fi stalls, requests hang, and a line forms out the door.

Here is how we tuned GDG SRU's service worker (`sw.js`), HTTP cache headers (`_headers`), and local boarding pass storage so attendees never get stranded offline.

## Three Caching Tiers Instead of One Blanket Rule

Not every file should be cached the same way. Treating an HTML page like a font file causes stale bugs; treating a font like an HTML page wastes megabytes on repeat visits. In `sw.js`, we split same-origin requests into three clear lanes:

1. **Network-First for HTML, `config.js`, JS & CSS**: Deployments and Mission Control edits appear right away without asking visitors to hard-refresh—while automatically falling back to the cached shell if the network drops.
2. **Cache-First for immutable fonts & vendor files**: WOFF2 font files under `/assets/fonts/` never change mid-flight, so we serve them straight from cache and avoid multi-megabyte refetches.
3. **Stale-While-Revalidate for images & icons**: Avatars, brand marks, and hero art paint instantaneously from cache while refreshing quietly in the background.

And for Mission Control (`/admin/` and `/assets/admin/`), requests always go **Network-First** with zero stale admin mutations served offline.

## The Subtle Trap: Immutable CSS + Service Worker Precaching

While optimizing our Lighthouse scores, we raised `/assets/css/*` in Cloudflare Pages `_headers` to:

```text
/assets/css/*
  Cache-Control: public, max-age=31536000, immutable
```

That made repeat page loads nearly instant—but it introduced a sneaky edge case during service worker upgrades: calling `cache.add(url)` on a cached immutable URL can read an older copy out of the browser's HTTP cache instead of fetching fresh bytes from the edge.

The fix in `sw.js` was a single line:

```js
cache.add(new Request(url, { cache: 'reload' }))
```

Now every time `CACHE_NAME` bumps (we verify consistency with a small CI audit script across all HTML files), the service worker bypasses the HTTP cache cleanly and guarantees every cached page shell matches the exact `?v=...` version deployed.

## Offline Boarding Passes (and Shared Lab PCs)

The single most important offline moment is the **check-in desk**. When a student registers for an event:

- Their ticket metadata and SVG QR code (`qr-svg.js`, zero external image dependency!) are saved inside `localStorage` under `gdg_reg_pass_v1_<eventId>`.
- Reopening `/events/` or `/events/register/` offline shows an **Offline ready — saved on this device** badge and lets them pull up their QR pass immediately—even in airplane mode.
- Because students also register from shared college lab computers, the pass toolbar includes a one-tap **Clear from this device** button so the next person at that desk never sees someone else's ticket.

## Measuring What Actually Matters

Fast on paper isn't fast for students. Alongside service worker tuning, we also measured and trimmed real bottlenecks:

- Reserving `main#app { min-height: 100svh; }` cut Cumulative Layout Shift (CLS) by **91–98%** across routes like `/join/` (`1.05 → 0.09`) and `/` (`0.89 → 0.02`).
- Batching DOM reads and writes in scroll listeners eliminated forced reflows on mobile.
- Deleting dead legacy CSS rules and respecting the persistent **Reduce motion** toggle keeps older budget Android phones snappy.

Next time you're standing in line before a workshop, try toggling airplane mode—your boarding pass, saved bookmarks, and core pages will still be right there.$gdgmd$
  )
on conflict (id) do update set
  series_id = excluded.series_id,
  slug = excluded.slug,
  title = excluded.title,
  author = excluded.author,
  description = excluded.description,
  category = excluded.category,
  external_url = excluded.external_url,
  reading_time_min = excluded.reading_time_min,
  published_at = coalesce(public.blog_entries.published_at, excluded.published_at),
  status = excluded.status,
  featured = excluded.featured,
  sort_order = excluded.sort_order,
  body_md = excluded.body_md;

commit;
