/* Mission Control → Events, Blog, Resource Hub.
 * One pattern for all three: a searchable list, and a side drawer for creating or editing.
 * The URL carries the open item (#/events/<id>, #/events/new) so any record can be linked to. */
(() => {
  'use strict';
  const MC = window.MC;
  const { $, $$, esc, safeUrl, slugify, when, until, icon, go, toast, audit, authErrorText, withSaving, formObject, istToIso, isoToIst, confirmDialog, drawer } = MC;
  const sb = () => MC.sb;

  const DEFAULT_SERIES = (window.GDG_SITE_DEFAULTS && window.GDG_SITE_DEFAULTS.blogSeries) || [
    {
      id: '11111111-1111-1111-1111-111111111101',
      title: 'Build in Public',
      slug: 'build-in-public',
      color: 'b',
      description: 'Behind-the-scenes logs of systems, tools, and platforms built by GDG SRU campus members. Code, architecture decisions, and bug-hunting journeys.',
      status: 'published',
      sort_order: 1
    },
    {
      id: '11111111-1111-1111-1111-111111111102',
      title: 'Cloud & AI Labs',
      slug: 'cloud-ai',
      color: 'g',
      description: 'Step-by-step guides, Google Cloud Study Jam labs, Gemini multimodal prompts, and serverless architectures.',
      status: 'published',
      sort_order: 2
    },
    {
      id: '11111111-1111-1111-1111-111111111103',
      title: 'Campus Dev Stories & Lessons',
      slug: 'campus-stories',
      color: 'y',
      description: 'Student journeys, hackathon retrospectives, career roadmaps, and lessons picked up while learning in public.',
      status: 'published',
      sort_order: 3
    }
  ];

  const DEFAULT_BLOGS = (window.GDG_SITE_DEFAULTS && window.GDG_SITE_DEFAULTS.blogEntries) || [
      {
          "id": "22222222-2222-2222-2222-222222222201",
          "series_id": "11111111-1111-1111-1111-111111111101",
          "slug": "architecting-gdg-sru",
          "title": "Architecting GDG SRU: From Zero to Cloudflare & Supabase",
          "description": "How we designed the modern platform, real-time leaderboard, and service worker shell.",
          "author": "Narayan Bora",
          "category": "Architecture",
          "external_url": "https://github.com/gdgsru",
          "reading_time_min": 6,
          "published_at": "2026-12-01T10:00:00Z",
          "featured": true,
          "sort_order": 1,
          "status": "published",
          "body_md": "Running a university developer chapter means handling sharp bursts of traffic. Most days a handful of students browse past workshops or learning links; on launch day or hackathon morning, hundreds of students open the site at the exact same second on shaky lecture-hall Wi-Fi to RSVP, pull up a QR boarding pass, or claim a certificate.\n\nWe wanted a stack that stays fast under spikes, costs next to nothing to run, and lets student organizers update content without touching Git or begging someone to redeploy. Here is the exact architecture behind `gdgsru.pages.dev`.\n\n## Why Static Pages + Supabase?\n\nInstead of maintaining a 24/7 application server, we split the platform cleanly into two halves:\n\n- **Static edge delivery on Cloudflare Pages** (`cloudflare-pages-site/`): Every public route ships as plain HTML, CSS, and vanilla JavaScript with strict security headers in `_headers` and clean URL rewrites in `_redirects`.\n- **Managed Postgres & APIs on Supabase**: All dynamic chapter state—events, registrations, certificates, blog posts, projects, resource links, and leaderboard scores—lives in Postgres protected by Row-Level Security (RLS).\n\n> If Supabase is briefly slow or campus Wi-Fi drops, static page shells still load immediately from the edge and service worker cache.\n\n## Public Views Over Raw Tables\n\nPublic visitors never query admin tables directly. Instead, every public screen reads from a dedicated read-only view declared with `security_invoker = true`:\n\n- `public_event_list` — published events, seat limits, prerequisites, and outcome recaps\n- `public_blog_list` — published series stories and native Markdown articles\n- `public_team_list` — leadership, advisors, and department cards\n- `public_resource_list` — student perks with freshness labels\n- `public_projects` — student showcase builds linked back to their events\n- `public_main_leaderboard` — names, points, and ranks only (never emails or roll numbers)\n\n```sql\ncreate or replace view public.public_blog_list with (security_invoker = true) as\n  select\n    id, title, author, description, image_url, category,\n    external_url, series_id, featured, sort_order, created_at,\n    slug, body_md, reading_time_min, published_at\n  from public.blog_entries\n  where status = 'published';\n```\n\n## Concurrency-Safe Event Registrations\n\nOne subtle bug in naive RSVP forms is overbooking: two students hit Submit on the last seat at the same moment and both get a ticket. Our `register_for_event` Postgres RPC locks the event row inside the transaction using `FOR UPDATE`, verifies capacity, checks duplicate emails and roll numbers, and returns a generic `ALREADY_REGISTERED` failure without ever leaking another attendee's name, roll number, or ticket code.\n\nWhen an event hits capacity, students can join the **waitlist** via `join_event_waitlist` instead of hitting a dead end.\n\n## Mission Control: Auth0 + Per-User Checkboxes\n\nChapter leads shouldn't share one master password. Mission Control (`/admin/`) uses **Auth0** integrated with Supabase Third-Party Auth so each organizer signs in with their own verified email.\n\nAuthorization happens inside Postgres via `public.has_perm(p_perm)`—not by hiding buttons in the browser. A check-in volunteer can get **Registrations** and **Attendance** only, a content lead can get **Blog**, **Projects**, and **Resources**, and only Owners can manage **Access & Roles**.\n\n## A Quick Note on How We Built It\n\nThis platform was built transparently with heavy AI collaboration (Antigravity, Gemini, Claude, and ChatGPT) across architecture, migrations, UI, and audits—with sole human direction, review, testing, and final decisions by **Narayan Bora**.\n\n## What We'd Improve Next\n\nMoving our blog natively onto `/blog/post.html` was a big step away from bouncing readers off-site. Next up on the roadmap: tightening Content Security Policy headers further, automated smoke tests in CI, and richer post-event outcome pages for every completed workshop.\n\nIf you're a student at SR University and want to contribute—writing code, docs, or your first story—check out the [GitHub org](https://github.com/gdgsru) or tap **Write a Blog** on the Blog page."
      },
      {
          "id": "22222222-2222-2222-2222-222222222202",
          "series_id": "11111111-1111-1111-1111-111111111101",
          "slug": "dynamic-certificate-studio-engine",
          "title": "Designing the Dynamic Certificate Studio Engine",
          "description": "Generating verified certificates on-the-fly with HTML5 Canvas and QR validation.",
          "author": "Tech Team",
          "category": "Design Systems",
          "external_url": "https://gdgsru.pages.dev/certificates/",
          "reading_time_min": 5,
          "published_at": "2026-12-08T10:00:00Z",
          "featured": false,
          "sort_order": 2,
          "status": "published",
          "body_md": "After a 120-student workshop, organizers used to spend an entire weekend generating PNG certificates in a design tool, uploading them one by one to Google Drive, and fixing misspelled names over DM for the next two weeks.\n\nWe replaced that entire manual pipeline with an **on-demand certificate engine** (`assets/js/cert-engine.js`) that runs right inside the attendee's browser. Nothing is pre-rendered, and no static certificate image files are stored on our servers.\n\n## The Core Idea: Deterministic On-Demand Rendering\n\nEvery certificate is simply a pure function:\n\n```text\n(template HTML + event details + verified attendee record) -> certificate\n```\n\nWhen a student visits `/certificates/` and submits their name plus roll number or email:\n\n1. The browser calls our `claim-certificate` Supabase Edge Function, which checks the confirmed attendance roster published by organizers.\n2. If verified, it returns the attendee's exact name, event title, event date, and unique credential ID.\n3. `cert-engine.js` loads the master template (`certificate-default-template.html`), substitutes placeholders, sanitizes the HTML, and mounts it inside a **sandboxed iframe**.\n4. From that preview, the student can download a high-resolution **PNG**, print/save a **PDF**, copy the verification URL, or click **Add to LinkedIn Profile** with the credential pre-filled.\n\n> Fix a typo in the attendance roster once, and the attendee gets a corrected certificate immediately on their next click—zero re-uploads required.\n\n## Treating Templates as Untrusted Input\n\nBecause Mission Control lets authorized organizers preview and customize HTML certificate templates, our engine treats every template as untrusted text and runs a three-layer safety pipeline:\n\n- **Escaped substitution**: Simple `{{key}}` placeholders HTML-escape every value. URL fields like `logo_url` run through an explicit allowlist allowing only `https://`, `http://`, `blob:`, or `data:image/`.\n- **Allowlist sanitizer**: Before mounting, the output passes through a DOM sanitizer that strips scripts, inline event handlers, forms, and nested iframes.\n- **Sandboxed preview**: The rendered document lives inside a sandboxed `<iframe>` with its own restrictive Content Security Policy.\n\n```js\nconst okUrl = (u) => {\n  const t = String(u || '').trim();\n  if (!t) return false;\n  if (t.startsWith('#')) return true;\n  if (t.startsWith('blob:') || t.startsWith('data:image/')) return true;\n  return /^https?:\\/\\/[^\\s\"'<>]+$/i.test(t);\n};\n```\n\n## Self-Hosted Fonts That Don't Flake Out\n\nNothing ruins a freshly downloaded certificate faster than a web font failing to load and silently falling back to Times New Roman inside canvas export.\n\nWe self-host the certificate font files via `/assets/fonts/cert-fonts.css` and embed them cleanly during rendering so downloads look identical on Chrome, Edge, mobile Safari, and slow campus networks.\n\n## Public Verification & LinkedIn Integration\n\nEvery credential carries a unique ID pointing to `/verify/?code=<CREDENTIAL_ID>`. Anyone—recruiters, faculty, or peers—can confirm whether a certificate is **active & authentic** or **revoked**, and students get a one-click **Add to LinkedIn Profile** button that pre-populates the organization name, issue date, credential ID, and verification link.\n\n## Lessons Learned\n\n- **One shared renderer eliminates drift.** Both the public `/certificates/` page and the Mission Control live preview call `window.GDGCert.buildDocument()`, so what organizers preview is pixel-for-pixel what students download.\n- **Clear status expectations reduce DMs.** Adding a 4-step status guide (*Check in → Roster published → Claim → Share & verify*) and a *Not finding my certificate?* checklist right under the claim form saves organizers dozens of repetitive messages after every session."
      },
      {
          "id": "22222222-2222-2222-2222-222222222203",
          "series_id": "11111111-1111-1111-1111-111111111101",
          "slug": "offline-first-pwa-campus-wifi",
          "title": "Offline-First PWA on Campus Wi-Fi",
          "description": "Caching core shells and assets so attendees never lose access during workshops.",
          "author": "Shivank",
          "category": "Web Performance",
          "external_url": "https://gdgsru.pages.dev/",
          "reading_time_min": 5,
          "published_at": "2026-12-15T10:00:00Z",
          "featured": false,
          "sort_order": 3,
          "status": "published",
          "body_md": "Every campus developer club learns this lesson the hard way: the website feels blazing fast in your dorm room, and then **120 students walk into a seminar hall** and everyone opens their QR check-in pass at the exact same moment. The Wi-Fi stalls, requests hang, and a line forms out the door.\n\nHere is how we tuned GDG SRU's service worker (`sw.js`), HTTP cache headers (`_headers`), and local boarding pass storage so attendees never get stranded offline.\n\n## Three Caching Tiers Instead of One Blanket Rule\n\nNot every file should be cached the same way. Treating an HTML page like a font file causes stale bugs; treating a font like an HTML page wastes megabytes on repeat visits. In `sw.js`, we split same-origin requests into three clear lanes:\n\n1. **Network-First for HTML, `config.js`, JS & CSS**: Deployments and Mission Control edits appear right away without asking visitors to hard-refresh—while automatically falling back to the cached shell if the network drops.\n2. **Cache-First for immutable fonts & vendor files**: WOFF2 font files under `/assets/fonts/` never change mid-flight, so we serve them straight from cache and avoid multi-megabyte refetches.\n3. **Stale-While-Revalidate for images & icons**: Avatars, brand marks, and hero art paint instantaneously from cache while refreshing quietly in the background.\n\nAnd for Mission Control (`/admin/` and `/assets/admin/`), requests always go **Network-First** with zero stale admin mutations served offline.\n\n## The Subtle Trap: Immutable CSS + Service Worker Precaching\n\nWhile optimizing our Lighthouse scores, we raised `/assets/css/*` in Cloudflare Pages `_headers` to:\n\n```text\n/assets/css/*\n  Cache-Control: public, max-age=31536000, immutable\n```\n\nThat made repeat page loads nearly instant—but it introduced a sneaky edge case during service worker upgrades: calling `cache.add(url)` on a cached immutable URL can read an older copy out of the browser's HTTP cache instead of fetching fresh bytes from the edge.\n\nThe fix in `sw.js` was a single line:\n\n```js\ncache.add(new Request(url, { cache: 'reload' }))\n```\n\nNow every time `CACHE_NAME` bumps (we verify consistency with a small CI audit script across all HTML files), the service worker bypasses the HTTP cache cleanly and guarantees every cached page shell matches the exact `?v=...` version deployed.\n\n## Offline Boarding Passes (and Shared Lab PCs)\n\nThe single most important offline moment is the **check-in desk**. When a student registers for an event:\n\n- Their ticket metadata and SVG QR code (`qr-svg.js`, zero external image dependency!) are saved inside `localStorage` under `gdg_reg_pass_v1_<eventId>`.\n- Reopening `/events/` or `/events/register/` offline shows an **Offline ready — saved on this device** badge and lets them pull up their QR pass immediately—even in airplane mode.\n- Because students also register from shared college lab computers, the pass toolbar includes a one-tap **Clear from this device** button so the next person at that desk never sees someone else's ticket.\n\n## Measuring What Actually Matters\n\nFast on paper isn't fast for students. Alongside service worker tuning, we also measured and trimmed real bottlenecks:\n\n- Reserving `main#app { min-height: 100svh; }` cut Cumulative Layout Shift (CLS) by **91–98%** across routes like `/join/` (`1.05 → 0.09`) and `/` (`0.89 → 0.02`).\n- Batching DOM reads and writes in scroll listeners eliminated forced reflows on mobile.\n- Deleting dead legacy CSS rules and respecting the persistent **Reduce motion** toggle keeps older budget Android phones snappy.\n\nNext time you're standing in line before a workshop, try toggling airplane mode—your boarding pass, saved bookmarks, and core pages will still be right there."
      }
  ];

  const DEFAULT_RESOURCES = (window.GDG_SITE_DEFAULTS && window.GDG_SITE_DEFAULTS.resources) || [
    {
      id: '33333333-3333-3333-3333-333333333301',
      kind: 'external',
      title: 'Google Cloud Skills Boost',
      description: 'Free hands-on labs, Google Cloud training courses, quests, and certification exam prep for students.',
      category: 'Cloud',
      resource_type: 'link',
      destination_url: 'https://www.cloudskillsboost.google/',
      access_type: 'free_tier',
      limitations: 'Monthly lab credits apply depending on active community campaigns.',
      eligibility: 'Open to all students with a Google account.',
      status: 'published',
      featured: true,
      sort_order: 1
    },
    {
      id: '33333333-3333-3333-3333-333333333302',
      kind: 'external',
      title: 'GitHub Student Developer Pack',
      description: 'Free access to the best developer tools, cloud credits, and domain names while you are a student.',
      category: 'Developer Tools',
      resource_type: 'link',
      destination_url: 'https://education.github.com/pack',
      access_type: 'student_access',
      limitations: 'Annual student verification required.',
      eligibility: 'Active university email or student ID required.',
      status: 'published',
      featured: true,
      sort_order: 2
    },
    {
      id: '33333333-3333-3333-3333-333333333303',
      kind: 'external',
      title: 'Google AI Studio & Gemini API',
      description: 'Prototype multimodal generative AI applications with state-of-the-art Gemini models and generate production code.',
      category: 'AI & Machine Learning',
      resource_type: 'link',
      destination_url: 'https://aistudio.google.com/',
      access_type: 'free_tier',
      limitations: 'Free tier rate limits apply (up to 15 RPM).',
      eligibility: 'Open to everyone.',
      status: 'published',
      featured: false,
      sort_order: 3
    },
    {
      id: '33333333-3333-3333-3333-333333333304',
      kind: 'gdg',
      title: 'GDG on Campus SR University Community Hub',
      description: 'Official community chapter portal for RSVPs, upcoming workshops, flagship dev fests, and community updates.',
      category: 'Community',
      resource_type: 'link',
      destination_url: 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/',
      access_type: 'free',
      limitations: 'None.',
      eligibility: 'Open to all SR University students and tech enthusiasts.',
      status: 'published',
      featured: true,
      sort_order: 1
    },
    {
      id: '33333333-3333-3333-3333-333333333305',
      kind: 'gdg',
      title: 'GDG SRU Open Source Repositories',
      description: 'Official chapter source code, web projects, workshop demo templates, and certificate engine blueprints.',
      category: 'Open Source',
      resource_type: 'link',
      destination_url: 'https://github.com/gdgsru',
      access_type: 'free',
      limitations: 'MIT / Apache 2.0 Open Source.',
      eligibility: 'Open to all developers.',
      status: 'published',
      featured: false,
      sort_order: 2
    }
  ];

    let eventCategories = [];
  async function loadEventCategories() {
    const defaults = window.GDG_SITE_DEFAULTS || {};
    const r = await sb().from('site_settings').select('value').eq('key', 'event_categories').maybeSingle();
    const saved = Array.isArray(r.data?.value) && r.data.value.length ? r.data.value : null;
    const fallbackNorm = (raw) => (raw || ['Cloud', 'Web', 'AI/ML', 'Android', 'Other']).map(x => typeof x === 'string' ? { name: x, active: true } : x);
    eventCategories = (defaults.normalizeCategories || fallbackNorm)(saved || defaults.eventCategories || ['Cloud', 'Web', 'AI/ML', 'Other']);
  }
  // Active categories, plus the event's current category even if it has been switched off.
  const eventCategoryOptions = (current) => eventCategories
    .filter((c) => c.active || c.name === current)
    .map((c) => ({ value: c.name, label: c.active ? c.name : `${c.name} (off)` }));

  const field = (f, v = '') => {
    const id = `f-${f.key}`, req = f.required ? ' required' : '';
    let input;
    if (f.type === 'select') input = `<select name="${f.key}" id="${id}">${(typeof f.options === 'function' ? f.options(v) : f.options).map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select>`;
    else if (f.type === 'textarea') {
      if (f.preview) {
        return `<div class="mc-field ${f.full ? 'full' : ''}"><div class="mc-md-editor"><div class="mc-md-head"><label for="${id}"><b>${esc(f.label)}</b></label><div class="mc-md-tabs" role="tablist"><button type="button" class="mc-md-tab active" data-tab-for="${id}" data-tab="write">${icon('edit')}Write</button><button type="button" class="mc-md-tab" data-tab-for="${id}" data-tab="preview">${icon('eye')}Live preview</button></div></div><textarea name="${f.key}" id="${id}" rows="${f.rows || 5}" class="mc-md-input"${req}></textarea><div id="${id}-preview" class="mc-md-preview" hidden></div><small class="muted mc-md-hint">Markdown supported: **bold**, *italic*, # heading, - bullet, [link](url), \`code\`, &gt; quote.</small></div></div>`;
      }
      input = `<textarea name="${f.key}" id="${id}" rows="${f.rows || 4}"${req}></textarea>`;
    }
    else if (f.type === 'checkbox') return `<label class="check full"><input type="checkbox" name="${f.key}"> ${esc(f.label)}</label>`;
    else input = `<input name="${f.key}" id="${id}" type="${f.type || 'text'}"${req}${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}${f.type === 'number' ? ' step="1"' : ''}>`;
    return `<label class="${f.full ? 'full' : ''}">${esc(f.label)}${input}${f.help ? `<small class="muted">${esc(f.help)}</small>` : ''}</label>`;
  };
  const fill = (form, row, fields) => {
    fields.forEach((f) => {
      const el = form.elements[f.key]; if (!el) return; const v = row?.[f.key];
      if (f.type === 'checkbox') el.checked = v == null ? !!f.default : !!v;
      else if (f.type === 'datetime') el.value = v ? isoToIst(v) : '';
      else el.value = v == null ? (f.default ?? '') : v;
    });
    if (form.elements.id) form.elements.id.value = row?.id || '';
  };
  const STATUS = [{ value: 'draft', label: 'Draft (hidden)' }, { value: 'published', label: 'Published' }, { value: 'archived', label: 'Archived' }];

  function ensureStudioPreviewCss(cfgKey) {
    const map = {
      events: '/assets/css/page-events.css?v=20261221-p2',
      projects: '/assets/css/page-events.css?v=20261221-p2',
      blog: '/assets/css/page-blogs.css?v=20261221-p2',
      'blog-series': '/assets/css/page-blogs.css?v=20261221-p2',
      resources: '/assets/css/page-perks.css?v=20261221-p2'
    };
    const href = map[cfgKey];
    if (!href) return;
    const anchor = document.querySelector('link[href*="mission-control.css"], link[href*="mc-console-design.css"]');
    const inject = (url) => {
      const base = url.split('?')[0];
      if ([...document.styleSheets].some((s) => (s.href || '').includes(base))) return;
      if ([...document.querySelectorAll('link[rel="stylesheet"]')].some((l) => (l.getAttribute('href') || '').includes(base))) return;
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(link, anchor);
      else document.head.appendChild(link);
    };
    inject('/assets/css/site-base.css?v=20261222-base1');
    inject(href);
  }

  function renderStudio(row, cfg, extra, rows) {
    ensureStudioPreviewCss(cfg.key);
    const isNew = !row;
    const PILL_KEYS = new Set(['category', 'status', 'event_mode', 'series_id', 'kind', 'access_type', 'color', 'start_at', 'end_at']);
    const ADVANCED_KEYS = new Set([
      'slug', 'event_tier', 'accent_color', 'rsvp_platform', 'syllabus_url',
      'discord_channel_url', 'program_milestones_text', 'resource_url',
      'calendar_enabled', 'certificates_ready', 'pinned_next_session',
      'featured', 'sort_order', 'limitations', 'eligibility'
    ]);

    const titleField = cfg.fields.find((f) => f.key === 'title') || { key: 'title', label: 'Title', required: true };
    const pillFields = cfg.fields.filter((f) => PILL_KEYS.has(f.key));
    const advancedFields = cfg.fields.filter((f) => ADVANCED_KEYS.has(f.key));
    const coreFields = cfg.fields.filter((f) => f.key !== 'title' && !PILL_KEYS.has(f.key) && !ADVANCED_KEYS.has(f.key));

    const renderStudioField = (f, v = '') => {
      const id = `f-${f.key}`, req = f.required ? ' required' : '';
      if (f.type === 'textarea') {
        if (f.preview) {
          return `<div class="mc-studio-field full"><div class="mc-md-editor"><div class="mc-md-head"><label for="${id}"><b>${esc(f.label)}</b></label><div class="mc-md-tabs" role="tablist"><button type="button" class="mc-md-tab active" data-tab-for="${id}" data-tab="write">${icon('edit')}Write</button><button type="button" class="mc-md-tab" data-tab-for="${id}" data-tab="preview">${icon('eye')}Live preview</button></div></div><textarea name="${f.key}" id="${id}" rows="${f.rows || 5}" class="mc-md-input"${req} placeholder="${esc(f.placeholder || '')}"></textarea><div id="${id}-preview" class="mc-md-preview" hidden></div><small class="muted mc-md-hint">Markdown supported: **bold**, *italic*, # heading, - bullet, [link](url), \`code\`, &gt; quote.</small></div></div>`;
        }
        return `<div class="mc-studio-field full"><label for="${id}"><b>${esc(f.label)}</b></label><textarea name="${f.key}" id="${id}" rows="${f.rows || 4}"${req} placeholder="${esc(f.placeholder || '')}"></textarea>${f.help ? `<small class="muted">${esc(f.help)}</small>` : ''}</div>`;
      }
      if (f.type === 'select') {
        const opts = typeof f.options === 'function' ? f.options(v) : f.options;
        return `<div class="mc-studio-field"><label for="${id}"><b>${esc(f.label)}</b></label><select name="${f.key}" id="${id}">${opts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select>${f.help ? `<small class="muted">${esc(f.help)}</small>` : ''}</div>`;
      }
      if (f.key === 'external_url') {
        return `<div class="mc-studio-field full" data-field="external_url"><div class="mc-field-header-row"><label for="${id}"><b>${esc(f.label)}</b>${f.required ? ' <span class="req" style="color:var(--red,#ea4335)">*</span>' : ''}</label><button type="button" class="mc-btn-fetch" id="mc-btn-fetch">${icon('cloud')}<span>Fetch article details</span></button></div><input name="${f.key}" id="${id}" type="url"${req} placeholder="${esc(f.placeholder || 'https://')}"><small class="muted">Optional for native GDG SRU articles. Paste an external link only to auto-fill metadata or attribute a cross-post.</small></div>`;
      }
      if (f.type === 'custom_questions') {
        return `<div class="mc-studio-field full" data-field="custom_questions"><div class="mc-field-header-row"><label><b>${esc(f.label)}</b></label><button type="button" class="mc-btn-fetch" id="mc-add-question">${icon('plus')}<span>Add question</span></button></div><input type="hidden" name="${f.key}" id="${id}"><div class="mc-q-list" id="mc-q-list"></div><small class="muted">${esc(f.help || 'Custom questions shown on the built-in event registration page (Full Name, Email, and Roll Number are included automatically).')}</small></div>`;
      }
      if (f.type === 'checkbox') return renderSwitch(f);
      return `<div class="mc-studio-field ${f.full ? 'full' : ''}" data-field="${f.key}"><label for="${id}"><b>${esc(f.label)}</b></label><input name="${f.key}" id="${id}" type="${f.type || 'text'}"${req}${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}${f.type === 'number' ? ' step="1"' : ''}>${f.help ? `<small class="muted">${esc(f.help)}</small>` : ''}</div>`;
    };

    const renderPill = (f, v = '') => {
      const id = `f-${f.key}`;
      if (f.type === 'select') {
        const opts = typeof f.options === 'function' ? f.options(v) : f.options;
        return `<div class="mc-pill-chip"><label for="${id}">${esc(f.label)}</label><select name="${f.key}" id="${id}">${opts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('')}</select></div>`;
      }
      if (f.type === 'datetime') {
        return `<div class="mc-pill-chip"><label for="${id}">${esc(f.label.replace(/\s*\(IST\)/i, ''))}</label><input type="datetime-local" name="${f.key}" id="${id}"></div>`;
      }
      if (!f.type || f.type === 'text') {
        return `<div class="mc-pill-chip"><label for="${id}">${esc(f.label)}</label><input type="text" name="${f.key}" id="${id}" class="mc-pill-inp" placeholder="e.g. ${esc(f.label)}"></div>`;
      }
      return '';
    };

    const renderSwitch = (f) => {
      const id = `f-${f.key}`;
      return `<div class="mc-switch-row"><div class="mc-switch-info"><b>${esc(f.label)}</b>${f.help ? `<small>${esc(f.help)}</small>` : ''}</div><label class="mc-switch" for="${id}"><input type="checkbox" name="${f.key}" id="${id}"><span class="mc-switch-slider"></span></label></div>`;
    };

    const topActions = `
      <button type="button" class="mc-studio-btn mc-studio-btn-preview" id="mc-studio-toggle-preview" title="Toggle attendee card preview">
        <span id="mc-preview-icon">${icon('eye')}</span> <span id="mc-preview-text">Hide preview</span>
      </button>
      ${!isNew ? `<button type="button" class="mc-studio-btn mc-studio-btn-danger" id="mc-studio-del" title="Delete">${icon('trash')}<span>Delete</span></button>` : ''}
      <button type="button" class="mc-studio-btn mc-studio-btn-cancel" id="mc-studio-cancel">Cancel</button>
      <button type="submit" form="mc-studio-form" class="mc-studio-btn mc-studio-btn-save" id="mc-studio-save-btn" title="Save changes (Ctrl+S)">
        ${icon('check')}<span>Save changes</span>
      </button>
    `;

    const studioHtml = `
      <div class="mc-studio-wrap">
        <div class="mc-studio-grid" id="mc-studio-grid">
          <!-- Left: Zen Minimal Form -->
          <div class="mc-studio-form-col">
            <form id="mc-studio-form" class="mc-studio-form">
              <input type="hidden" name="id">

              <!-- Headline Title (Auto-expanding) -->
              <div class="mc-studio-title-box">
                <textarea name="title" id="f-title" class="mc-studio-title-inp" placeholder="${esc(titleField.label || 'Title')}…" rows="1" autocomplete="off" required></textarea>
              </div>

              <!-- Metadata Pill Bar -->
              ${pillFields.length ? `<div class="mc-studio-pills">${pillFields.map((f) => renderPill(f, row?.[f.key])).join('')}</div>` : ''}

              <!-- Core Essential Panel -->
              <div class="mc-studio-panel">
                <div class="mc-studio-field-row">
                  ${coreFields.map((f) => renderStudioField(f, row?.[f.key])).join('')}
                </div>
              </div>

              <!-- Collapsible Advanced Options Accordion -->
              ${advancedFields.length || cfg.drawerExtra ? `
                <div class="mc-accordion" id="mc-studio-accordion">
                  <button type="button" class="mc-accordion-toggle" id="mc-accordion-toggle">
                    <span class="mc-accordion-toggle-title">
                      <span>⚙️</span> Advanced &amp; Publishing Options
                    </span>
                    <span class="mc-accordion-arrow">▼</span>
                  </button>
                  <div class="mc-accordion-content">
                    <div class="mc-studio-field-row">
                      ${advancedFields.filter((f) => f.type !== 'checkbox').map((f) => renderStudioField(f, row?.[f.key])).join('')}
                    </div>
                    ${advancedFields.filter((f) => f.type === 'checkbox').map((f) => renderSwitch(f)).join('')}
                    ${cfg.drawerExtra ? cfg.drawerExtra(row) : ''}
                  </div>
                </div>
              ` : ''}
            </form>
          </div>

          <!-- Right: 100% Exact Live Attendee Preview -->
          <div class="mc-studio-preview-col" id="mc-studio-preview-col">
            <div class="mc-studio-preview-head">
              <span class="mc-studio-preview-tag">Live preview</span>
            </div>
            <div class="mc-studio-card-mount" id="mc-studio-card-mount">
              <!-- Live Card Rendered by GDG16 -->
            </div>
            <p class="mc-studio-preview-note">
              Rendered live via <code>GDG16</code> with authentic production stylesheets and Google Sans typography.
            </p>
          </div>
        </div>
      </div>
    `;

    const crumbTitle = `
      <div class="mc-studio-top-crumb">
        <a href="#/${cfg.key}" class="mc-studio-crumb-back" id="mc-studio-crumb-back" title="Back to ${esc(cfg.title)}">
          ${icon('arrow-left')}
          <span>${esc(cfg.title)}</span>
        </a>
        <span class="mc-studio-crumb-sep">/</span>
        <span class="mc-studio-crumb-curr">${isNew ? 'New' : 'Edit'} ${esc(cfg.title.replace(/s$/, ''))}</span>
      </div>
    `;
    MC.setWorkspace(`${isNew ? 'New' : 'Edit'} ${cfg.title.replace(/s$/, '')}`, studioHtml, topActions);
    document.body.classList.add('mc-studio-active');
    const pageTitleEl = $('#admin-page-title');
    if (pageTitleEl) pageTitleEl.innerHTML = crumbTitle;
    const form = $('#mc-studio-form');
    if (!form) return;

    fill(form, row || {}, cfg.fields);
    if (isNew) {
      cfg.fields.forEach((f) => {
        if (f.default !== undefined && form.elements[f.key] && f.type !== 'checkbox') {
          form.elements[f.key].value = f.default;
        }
      });
    }

    const titleEl = form.elements.title;
    if (titleEl && titleEl.tagName === 'TEXTAREA') {
      const autoExpand = () => {
        titleEl.style.height = 'auto';
        titleEl.style.height = Math.max(44, titleEl.scrollHeight) + 'px';
      };
      titleEl.addEventListener('input', autoExpand);
      titleEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          const firstInp = form.querySelector('.mc-studio-panel input, .mc-studio-panel textarea');
          if (firstInp) firstInp.focus();
        }
      });
      autoExpand();
      setTimeout(autoExpand, 40);
    }

    const studioRef = {
      markDirty: () => {},
      clean: () => {},
      close: () => go(cfg.key),
      el: form
    };
    cfg.wire?.(form, row, studioRef, extra);

    // Live 100% exact attendee preview renderer
    const updateExactPreview = () => {
      const mount = $('#mc-studio-card-mount');
      if (!mount || !window.GDG16) return;
      const f = formObject(form);
      cfg.fields.forEach((x) => {
        if (x.type === 'checkbox') f[x.key] = !!form.elements[x.key]?.checked;
      });

      const previewTitle = (form.elements.title?.value || f.title || '').trim() || (isNew ? `New ${cfg.title.replace(/s$/, '')}` : 'Untitled');

      if (cfg.key === 'events') {
        const tier = form.elements.event_tier?.value || 'standard';
        const isProg = tier === 'program';
        const milestones = (form.elements.program_milestones_text?.value || f.program_milestones_text || '').split('\n').map((l) => l.trim()).filter(Boolean).map((line, idx) => ({ week: idx + 1, title: line.replace(/^Week\s*\d+\s*:\s*/i, '') }));

        const startIso = form.elements.start_at?.value ? istToIso(form.elements.start_at.value) : (row?.start_at || new Date(Date.now() + 86400000 * 3).toISOString());
        const endIso = form.elements.end_at?.value ? istToIso(form.elements.end_at.value) : null;
        const mode = form.elements.event_mode?.value || 'in_person';
        const venue = form.elements.venue?.value || (mode === 'virtual' ? 'Online Session' : 'SR University Tech Auditorium');
        const rsvp = form.elements.rsvp_url?.value || form.elements.registration_url?.value || 'https://gdg.community.dev/';
        const banner = form.elements.banner_url?.value || form.elements.image_url?.value || '';
        const capVal = Number(form.elements.max_capacity?.value || 0);
        const cap = Number.isFinite(capVal) && capVal > 0 ? capVal : null;
        const regEnabled = form.elements.registration_enabled ? !!form.elements.registration_enabled.checked : true;
        const slugVal = (form.elements.slug?.value || slugify(previewTitle) || 'preview-event').trim();

        const pData = {
          title: previewTitle,
          slug: slugVal,
          category: form.elements.category?.value || 'Cloud',
          summary: form.elements.summary?.value || form.elements.description?.value || '',
          start_at: startIso,
          end_at: endIso,
          timezone: 'Asia/Kolkata',
          speakers: form.elements.speakers?.value || form.elements.speaker?.value || '',
          speaker: form.elements.speakers?.value || form.elements.speaker?.value || '',
          event_mode: mode,
          venue: venue,
          rsvp_url: rsvp,
          registration_url: rsvp,
          registration_enabled: regEnabled,
          total: cap,
          left: cap,
          banner_url: banner,
          image_url: banner,
          certificates_ready: !!form.elements.certificates_ready?.checked,
          resource_url: form.elements.resource_url?.value || '',
          discord_channel_url: form.elements.discord_channel_url?.value || '',
          syllabus_url: form.elements.syllabus_url?.value || '',
          program_milestones: milestones.length ? milestones : [{ week: 1, title: 'Orientation & Kickoff' }, { week: 2, title: 'Hands-on Labs' }],
          no: row?.no || 1
        };
        mount.innerHTML = isProg ? GDG16.program(pData, 0) : GDG16.ticket(pData, 0);
      } else if (cfg.key === 'blog') {
        const sId = form.elements.series_id?.value;
        const seriesObj = blogSeries.find((s) => s.id === sId);
        const bodyMd = String(form.elements.body_md?.value || '').trim();
        const minsVal = Number(form.elements.reading_time_min?.value || 0) || (bodyMd ? Math.max(1, Math.round(bodyMd.split(/\s+/).filter(Boolean).length / 200)) : 0);
        const slugVal = String(form.elements.slug?.value || '').trim() || slugify(previewTitle || '');
        const pData = {
          title: previewTitle,
          text: form.elements.description?.value || (bodyMd ? 'Read this story directly on GDG SRU.' : ''),
          image: form.elements.image_url?.value || '',
          tag: seriesObj ? seriesObj.title : (form.elements.category?.value || 'Article'),
          author: form.elements.author?.value || 'GDG SRU',
          href: slugVal ? `/blog/post.html?slug=${encodeURIComponent(slugVal)}` : '#',
          key: (seriesObj && seriesObj.color) || 'b',
          external: false,
          meta: minsVal ? `${minsVal} min read →` : 'Read story →'
        };
        mount.innerHTML = GDG16.blog(pData, 0);
      } else if (cfg.key === 'resources') {
        const pData = {
          title: previewTitle,
          text: form.elements.description?.value || 'Explore this resource.',
          image: form.elements.image_url?.value || '',
          kind: (form.elements.resource_type?.value ? form.elements.resource_type.value.toUpperCase() : 'RESOURCE'),
          chip: form.elements.access_type?.value === 'free' ? 'Free for members' : (form.elements.access_type?.value === 'student_access' ? 'Student Access' : 'Free tier'),
          url: form.elements.destination_url?.value || '',
          cta: 'Open resource',
          tags: [form.elements.category?.value, form.elements.access_type?.value].filter(Boolean),
          steps: form.elements.eligibility?.value ? [form.elements.eligibility.value] : (form.elements.limitations?.value ? [form.elements.limitations.value] : undefined)
        };
        mount.innerHTML = GDG16.perk(pData, 0);
      } else if (cfg.key === 'blog-series') {
        const tone = form.elements.color?.value || 'b';
        const colorHex = { b: '#4285f4', g: '#34a853', y: '#fbbc04', r: '#ea4335' }[tone] || '#4285f4';
        mount.innerHTML = `
          <div style="border-left: 4px solid ${colorHex}; padding: 14px 18px; background: var(--sunk); border-radius: var(--r-m); margin-bottom: 12px;">
            <span class="tag" style="background:${colorHex}; color:#fff; margin-bottom: 8px; display:inline-block;">/${esc(form.elements.slug?.value || 'series-slug')}</span>
            <h3 style="margin: 4px 0 6px; font-size: 17px; font-weight:700;">${esc(previewTitle)}</h3>
            <p style="margin: 0; font-size: 12px; color: var(--ink-2);">${esc(form.elements.description?.value || 'No description yet.')}</p>
          </div>
          <div style="font-size:11px; text-transform:uppercase; font-weight:700; color:var(--ink-3); margin-bottom:8px;">Sample Child Story in this Series:</div>
          ${GDG16.blog({ title: 'Sample Story under ' + previewTitle, text: 'This is how stories attached to this series will appear on the public site.', tag: previewTitle, author: 'GDG SRU', key: tone, href: '#' }, 0)}
        `;
      }
    };

    updateExactPreview();
    form.addEventListener('input', updateExactPreview);
    form.addEventListener('change', updateExactPreview);

    // Clicks on form: accordion toggle & markdown tabs
    form.addEventListener('click', (e) => {
      const acc = e.target.closest('#mc-accordion-toggle');
      if (acc) {
        e.preventDefault();
        $('#mc-studio-accordion')?.classList.toggle('open');
        return;
      }

      const btn = e.target.closest('.mc-md-tab');
      if (btn) {
        e.preventDefault();
        const targetId = btn.dataset.tabFor;
        const mode = btn.dataset.tab;
        const editor = btn.closest('.mc-md-editor');
        const ta = $(`#${targetId}`, form);
        const prev = $(`#${targetId}-preview`, form);
        if (!ta || !prev) return;
        $$('.mc-md-tab', editor).forEach((b) => b.classList.toggle('active', b === btn));
        if (mode === 'preview') {
          prev.innerHTML = MC.renderMarkdown(ta.value);
          ta.hidden = true;
          prev.hidden = false;
        } else {
          ta.hidden = false;
          prev.hidden = true;
          ta.focus();
        }
      }
    });

    const debouncedMd = (MC.debounce || ((fn) => fn))((el) => {
      const prev = $(`#${el.id}-preview`, form);
      if (prev && !prev.hidden) {
        prev.innerHTML = MC.renderMarkdown(el.value);
      }
    }, 100);
    form.addEventListener('input', (e) => {
      if (e.target.matches('.mc-md-input')) {
        debouncedMd(e.target);
      }
    });

    // Toggle preview pane
    let previewHidden = false;
    const btnTogglePrev = $('#mc-studio-toggle-preview');
    if (btnTogglePrev) {
      btnTogglePrev.onclick = () => {
        previewHidden = !previewHidden;
        $('#mc-studio-grid')?.classList.toggle('preview-hidden', previewHidden);
        $('#mc-preview-text').textContent = previewHidden ? 'Show preview' : 'Hide preview';
        $('#mc-preview-icon').textContent = previewHidden ? '👁️‍🗨️' : '👁️';
      };
    }

    // Navigation
    $('#mc-studio-back')?.addEventListener('click', () => go(cfg.key));
    $('#mc-studio-cancel')?.addEventListener('click', () => go(cfg.key));
    $('#mc-studio-crumb-link')?.addEventListener('click', (e) => { e.preventDefault(); go(cfg.key); });

    // Keyboard shortcut Ctrl+S
    const handleKeydown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
      }
    };
    window.addEventListener('keydown', handleKeydown, { once: true });

    // Delete
    $('#mc-studio-del')?.addEventListener('click', async () => {
      if (!(await confirmDialog({ title: `Delete ${row[cfg.titleKey]}?`, body: 'This cannot be undone.', confirm: 'Delete', danger: true }))) return;
      const r = await sb().from(cfg.table).delete().eq('id', row.id);
      if (r.error) return toast(authErrorText(r.error));
      await audit('delete', cfg.table, row.id);
      MC.dropCache();
      toast('Deleted.', true);
      go(cfg.key);
    });

    // Submit / Save
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      withSaving(form, async () => {
        const f = formObject(form), id = f.id; delete f.id;
        cfg.fields.forEach((x) => {
          if (x.type === 'checkbox') f[x.key] = !!form.elements[x.key]?.checked;
          if (x.type === 'datetime') f[x.key] = istToIso(f[x.key]);
          if (x.nullable && f[x.key] === '') f[x.key] = null;
          if (x.type === 'number') {
            if (x.nullable && (f[x.key] === '' || f[x.key] == null)) f[x.key] = null;
            else { f[x.key] = Number(f[x.key] || 0); if (!Number.isFinite(f[x.key])) f[x.key] = x.nullable ? null : 0; }
          }
        });
        const bad = cfg.validate?.(f); if (bad) return toast(bad);
        if (cfg.before) { const stop = await cfg.before(f, id); if (stop) return toast(stop); }
        let r = id ? await sb().from(cfg.table).update(f).eq('id', id).select('id') : await sb().from(cfg.table).insert(f).select('id');
        let usedLegacyFallback = false;
        if (r.error && (r.error.code === '42703' || /column .* does not exist|schema cache/i.test(r.error.message || ''))) {
          const legacyPayload = { ...f };
          const newCols = ['event_tier', 'event_mode', 'accent_color', 'banner_url', 'speakers', 'rsvp_url', 'rsvp_platform', 'join_link', 'syllabus_url', 'discord_channel_url', 'program_milestones', 'resource_url', 'calendar_enabled', 'certificates_ready', 'registration_enabled', 'max_capacity', 'custom_questions', 'prerequisites', 'slug', 'body_md', 'reading_time_min', 'published_at'];
          newCols.forEach((k) => delete legacyPayload[k]);
          if (f.speakers) legacyPayload.speaker = f.speakers;
          if (f.rsvp_url) legacyPayload.registration_url = f.rsvp_url;
          if (f.join_link) legacyPayload.online_url = f.join_link;
          if (f.event_tier === 'flagship') legacyPayload.featured = true;

          r = id ? await sb().from(cfg.table).update(legacyPayload).eq('id', id).select('id') : await sb().from(cfg.table).insert(legacyPayload).select('id');
          usedLegacyFallback = !r.error;
        }
        if (id && Array.isArray(r.data) && !r.data.length && !r.error) {
          r = await sb().from(cfg.table).upsert({ ...f, id }).select('id');
        }
        if (r.error) return toast(authErrorText(r.error));
        if (id && Array.isArray(r.data) && !r.data.length) return toast('Nothing was saved: this item no longer exists or you do not have permission. Reload and try again.');
        await audit(id ? 'update' : 'create', cfg.table, id || f[cfg.titleKey]);
        MC.dropCache();
        const saveMsg = usedLegacyFallback
          ? (cfg.table === 'blog_entries'
            ? 'Saved metadata! (Run 20261223130000_native_blog_posts.sql in Supabase to save native Markdown articles & slugs.)'
            : 'Saved! (Note: Run the latest SQL migration in Supabase to enable all new fields.)')
          : (f.status && f.status !== 'published' && cfg.table !== 'events' ? `Saved as ${f.status}. Not visible to the public until it is Published.` : f.status === 'published' || !f.status ? 'Saved.' : `Saved as ${f.status}. Not visible to the public until Status is Published.`);
        toast(saveMsg, true);
        go(cfg.key);
      });
    });
  }

  async function entityPage(route, cfg) {
    let rows = [];
    let isServingDefaults = false;
    try {
      const { data, error } = await sb().from(cfg.table).select('*').order(cfg.order.col, { ascending: cfg.order.asc ?? true });
      if (!error && Array.isArray(data)) {
        rows = data;
      } else if (error) {
        console.warn(`[MC] Query error for ${cfg.table}:`, error);
        if (cfg.defaults && cfg.defaults.length > 0) {
          rows = cfg.defaults.map((x) => ({ ...x }));
          isServingDefaults = true;
        } else {
          throw error;
        }
      }
    } catch (err) {
      if (cfg.defaults && cfg.defaults.length > 0) {
        rows = cfg.defaults.map((x) => ({ ...x }));
        isServingDefaults = true;
      } else {
        throw err;
      }
    }
    const extra = cfg.load ? await cfg.load(rows) : {};

    // If sub-route is present (creating new or editing existing), launch Zen Minimal Studio Mode!
    if (route.sub) {
      const row = route.sub === 'new' ? null : rows.find((x) => x.id === route.sub);
      if (route.sub !== 'new' && !row) {
        toast('That item no longer exists.');
        return go(cfg.key);
      }
      return renderStudio(row, cfg, extra, rows);
    }

    let q = '', status = 'all', seriesFilter = route?.params?.series || 'all';
    const list = () => rows.filter((r) =>
      (status === 'all' || r.status === status) &&
      (cfg.key !== 'blog' || seriesFilter === 'all' || (seriesFilter === '__none__' ? !r.series_id : r.series_id === seriesFilter)) &&
      (!q || `${r[cfg.titleKey]} ${r.category || ''} ${r.author || ''} ${r.slug || ''}`.toLowerCase().includes(q))
    );
    const drawList = () => {
      const l = list();
      $('#mc-list').innerHTML = l.length ? l.map((r) => cfg.row(r, extra)).join('') : `<li class="mc-empty"><b>${rows.length ? 'Nothing matches those filters.' : cfg.empty}</b>${rows.length ? '' : `<button type="button" data-new>${icon('plus')}${esc(cfg.newLabel)}</button>`}</li>`;
      $('#mc-total').textContent = `${l.length} of ${rows.length}`;
    };
    const counts = (s) => s === 'all' ? rows.length : rows.filter((r) => r.status === s).length;
    const summaryHTML = `<div class="mc-summary-bar"><div class="mc-sum-item"><span class="mc-sum-val">${rows.length}</span><span class="mc-sum-label">Total</span></div><div class="mc-sum-item ok"><span class="mc-sum-dot green"></span><span class="mc-sum-val">${counts('published')}</span><span class="mc-sum-label">Published</span></div><div class="mc-sum-item warn"><span class="mc-sum-dot yellow"></span><span class="mc-sum-val">${counts('draft')}</span><span class="mc-sum-label">Drafts</span></div>${cfg.statuses.includes('archived') ? `<div class="mc-sum-item"><span class="mc-sum-dot gray"></span><span class="mc-sum-val">${counts('archived')}</span><span class="mc-sum-label">Archived</span></div>` : ''}</div>`;
    const isBlogTab = cfg.key === 'blog' || cfg.key === 'blog-series';
    const blogSubtabsHTML = isBlogTab
      ? `<nav class="mc-subtabs" aria-label="Blog sections"><a href="#/blog"${cfg.key === 'blog' ? ' aria-current="page"' : ''}>Posts</a><a href="#/blog-series"${cfg.key === 'blog-series' ? ' aria-current="page"' : ''}>Series</a></nav>`
      : '';
    const blogSeriesFilterHTML = cfg.key === 'blog'
      ? `<select id="mc-series-filter" aria-label="Filter by series" style="width:auto;min-width:150px;height:36px"><option value="all">All series</option>${blogSeries.map((s) => `<option value="${esc(s.id)}"${seriesFilter === s.id ? ' selected' : ''}>${esc(s.title)}</option>`).join('')}<option value="__none__"${seriesFilter === '__none__' ? ' selected' : ''}>Standalone</option></select>`
      : '';
    const syncBannerHTML = isServingDefaults ? `
      <div class="mc-sync-banner" style="background:var(--card-bg,#16171d);border:1px solid rgba(66,133,244,0.35);border-radius:12px;padding:14px 18px;margin-bottom:18px;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:12px;flex:1 1 300px">
          <span style="display:inline-flex;align-items:center;gap:6px;background:rgba(66,133,244,0.18);color:#8ab4f8;border-radius:999px;padding:4px 12px;font-size:12px;font-weight:600;white-space:nowrap">${icon('cloud')} Live Public Defaults</span>
          <p class="muted small" style="margin:0;line-height:1.4">These <b>${rows.length}</b> default items are currently live on the public site. Sync them to Supabase so you can edit, customize, or delete them in Mission Control.</p>
        </div>
        <button type="button" class="mc-btn-primary" id="mc-sync-defaults-btn" style="white-space:nowrap;padding:8px 16px;font-size:13px;cursor:pointer">
          ${icon('upload')} Sync ${esc(cfg.title)} to Database
        </button>
      </div>` : '';
    const extraTopBtn = cfg.key === 'events'
      ? `<button type="button" class="button-outline" id="mc-sample-event-btn" title="Create an upcoming sample event with custom registration questions">Add sample event</button>`
      : '';
    const pageTitle = isBlogTab ? 'Blog' : cfg.title;
    MC.setWorkspace(pageTitle, `${blogSubtabsHTML}<p class="mc-lead">${esc(cfg.lead)}</p>${syncBannerHTML}${summaryHTML}<div class="mc-toolbar"><div class="mc-find">${icon('search')}<input type="search" id="mc-q" placeholder="Search ${esc(cfg.title.toLowerCase())}…" aria-label="Search ${esc(cfg.title)}"><button type="button" class="mc-find-clear" id="mc-q-clear" aria-label="Clear search" hidden>×</button></div>${blogSeriesFilterHTML}<div class="mc-chips" role="group" aria-label="Filter by status">${['all', ...cfg.statuses].map((s) => `<button type="button" data-status="${s}" aria-pressed="${s === 'all'}" class="mc-chip-btn ${s}">${s === 'all' ? 'All' : s[0].toUpperCase() + s.slice(1)} <span class="mc-chip-count">${counts(s)}</span></button>`).join('')}</div><span class="muted small" id="mc-total"></span></div><ul class="mc-list" id="mc-list"></ul>`,
      `${extraTopBtn}<button type="button" data-new>${icon('plus')}${esc(cfg.newLabel)}</button>`);
    drawList();

    const ws = $('#admin-workspace'), top = $('#mc-page-actions');
    const sf = $('#mc-series-filter', ws);
    if (sf) sf.addEventListener('change', () => { seriesFilter = sf.value; drawList(); });

    // Home Page Blog Series toggle handler (auto-saves to site_settings.home_blog_series)
    const updateHomeSeriesUI = (selectedIds) => {
      const selSet = new Set(selectedIds);
      $$('[data-toggle-home-series]', ws).forEach((btn) => {
        const sid = btn.dataset.toggleHomeSeries;
        const on = selSet.has(sid);
        btn.setAttribute('aria-pressed', String(on));
        btn.className = on ? 'mc-home-pin-btn is-on' : 'button-outline mc-home-pin-btn';
        btn.innerHTML = on ? `${icon('check')}<span>On Home</span>` : `${icon('plus')}<span>Show on Home</span>`;
      });
      const bar = $('#mc-home-series-summary', ws);
      if (bar) {
        if (selectedIds.length) {
          const names = selectedIds
            .map((id) => rows.find((r) => r.id === id)?.title)
            .filter(Boolean);
          bar.innerHTML = `<b>Home page showing ${names.length} selected ${names.length === 1 ? 'series' : 'series'}:</b> ${esc(names.join(', '))} <button type="button" class="text-link" id="mc-home-series-reset" style="margin-left:8px">Reset to auto</button>`;
        } else {
          bar.innerHTML = `<b>Home page:</b> Automatic — showing the first 3 published series in display order. Toggle <b>Show on Home</b> on any series below to choose manually.`;
        }
      }
    };

    if (cfg.key === 'blog-series') {
      let currentHomeIds = Array.isArray(extra?.homeSeriesIds) ? [...extra.homeSeriesIds] : [];
      const banner = document.createElement('div');
      banner.className = 'mc-home-series-bar';
      banner.id = 'mc-home-series-summary';
      const toolbar = $('.mc-toolbar', ws);
      if (toolbar) toolbar.parentNode.insertBefore(banner, toolbar);
      updateHomeSeriesUI(currentHomeIds);

      const saveHomeIds = async (nextIds, btn) => {
        if (btn) btn.disabled = true;
        try {
          const res = await sb().from('site_settings').upsert({
            key: 'home_blog_series',
            value: nextIds,
            updated_at: new Date().toISOString()
          });
          if (res.error) { toast(authErrorText(res.error)); return; }
          currentHomeIds = nextIds;
          if (extra) extra.homeSeriesIds = nextIds;
          await audit('update', 'site_settings', `home_blog_series (${nextIds.length})`);
          updateHomeSeriesUI(currentHomeIds);
          toast(nextIds.length ? `Home page updated (${nextIds.length} series pinned).` : 'Home page reset to automatic.', true);
        } catch (err) {
          toast(authErrorText(err));
        } finally {
          if (btn) btn.disabled = false;
        }
      };

      ws.addEventListener('click', (e) => {
        const pinBtn = e.target.closest('[data-toggle-home-series]');
        if (pinBtn) {
          const sid = pinBtn.dataset.toggleHomeSeries;
          const next = currentHomeIds.includes(sid)
            ? currentHomeIds.filter((x) => x !== sid)
            : [...currentHomeIds, sid];
          saveHomeIds(next, pinBtn);
          return;
        }
        if (e.target.closest('#mc-home-series-reset')) {
          saveHomeIds([], e.target.closest('#mc-home-series-reset'));
        }
      });
    }
    const qIn = $('#mc-q'), qClear = $('#mc-q-clear');
    const debouncedSearch = (MC.debounce || ((fn) => fn))(() => {
      q = qIn.value.trim().toLowerCase();
      if (qClear) qClear.hidden = !q;
      drawList();
    }, 80);
    qIn.addEventListener('input', debouncedSearch);
    qClear?.addEventListener('click', () => {
      qIn.value = '';
      q = '';
      qClear.hidden = true;
      qIn.focus();
      drawList();
    });
    ws.onclick = (e) => {
      const s = e.target.closest('[data-status]'); if (s) { status = s.dataset.status; $$('[data-status]', ws).forEach((b) => b.setAttribute('aria-pressed', String(b === s))); drawList(); return; }
      const ed = e.target.closest('[data-edit]'); if (ed) return go(cfg.key, {}, ed.dataset.edit);
      if (e.target.closest('[data-new]')) return go(cfg.key, {}, 'new');
      const dup = e.target.closest('[data-dup]'); if (dup && cfg.duplicate) cfg.duplicate(rows.find((r) => r.id === dup.dataset.dup)).then(() => { MC.dropCache(); MC.render(); });
    };
    top.onclick = (e) => {
      if (e.target.closest('[data-new]')) return go(cfg.key, {}, 'new');
      const sampleBtn = e.target.closest('#mc-sample-event-btn');
      if (sampleBtn) {
        withSaving(sampleBtn, async () => {
          const start = new Date(Date.now() + 7 * 86400000);
          start.setHours(11, 0, 0, 0);
          const end = new Date(start.getTime() + 2 * 3600000);
          const slug = `sample-gemini-workshop-${Date.now().toString(36).slice(-4)}`;
          const samplePayload = {
            title: 'Sample Workshop: Building with Gemini & Cloud Run',
            slug,
            category: 'AI/ML',
            summary: 'Hands-on session building serverless AI apps with Gemini API and deploying to Cloud Run.',
            description: 'Join GDG on Campus SR University for an interactive hands-on workshop.\n\nWhat you will build:\n- Structured prompts & tool calling with Gemini\n- Deploying a live serverless endpoint on Google Cloud Run\n- Live Q&A and digital certificate claim after attendance check-in',
            start_at: start.toISOString(),
            end_at: end.toISOString(),
            timezone: 'Asia/Kolkata',
            event_tier: 'standard',
            event_mode: 'in_person',
            venue: 'Block C · Seminar Hall 2',
            speakers: 'GDG SRU Tech Team',
            speaker: 'GDG SRU Tech Team',
            registration_enabled: true,
            max_capacity: 120,
            custom_questions: [
              { id: 'q_branch', label: 'Branch & Year', type: 'select', required: true, options: ['CSE 2nd Year', 'CSE 3rd Year', 'AI & DS', 'ECE', 'Other'] },
              { id: 'q_github', label: 'GitHub Profile URL (optional)', type: 'text', required: false, placeholder: 'https://github.com/username' },
              { id: 'q_laptop', label: 'I will bring my own laptop for hands-on labs', type: 'checkbox', required: true }
            ],
            calendar_enabled: true,
            status: 'published'
          };
          let res = await sb().from('events').insert(samplePayload).select('id').single();
          if (res.error && (res.error.code === '42703' || /column .* does not exist|schema cache/i.test(res.error.message || ''))) {
            const legacy = { ...samplePayload };
            ['event_tier', 'event_mode', 'speakers', 'registration_enabled', 'max_capacity', 'custom_questions', 'calendar_enabled'].forEach((k) => delete legacy[k]);
            res = await sb().from('events').insert(legacy).select('id').single();
          }
          if (res.error) return toast(authErrorText(res.error));
          await audit('create', 'events', slug);
          MC.dropCache();
          toast('Sample upcoming event created!', true);
          MC.render();
        });
      }
    };
    const syncBtn = $('#mc-sync-defaults-btn', ws);
    if (syncBtn && cfg.defaults) {
      syncBtn.onclick = () => {
        withSaving(syncBtn, async () => {
          try {
            if (cfg.key === 'blog') {
              // Ensure parent blog series exist before inserting child blog posts
              await sb().from('blog_series').upsert(DEFAULT_SERIES);
            }
            const res = await sb().from(cfg.table).upsert(cfg.defaults);
            if (res.error) return toast(authErrorText(res.error));
            await audit('sync_defaults', cfg.table, `${cfg.defaults.length} items`);
            MC.dropCache();
            toast(`Successfully synced ${cfg.defaults.length} items to database!`, true);
            MC.render();
          } catch (e) {
            toast(authErrorText(e));
          }
        });
      };
    }
    MC.bindDeleteButtons(ws);
  }

  /* ---------------- Events ---------------- */
  const eventFields = [
    { key: 'event_tier', label: 'Event Tier', type: 'select', default: 'standard', options: [
      { value: 'flagship', label: 'Flagship Event (Hero Showcase Banner)' },
      { value: 'program', label: '◷ Month-Long Program (Cohort, Study Jam)' },
      { value: 'standard', label: 'Standard Event (Workshop, Tech Talk)' }
    ], full: true, help: 'Changes layout and fields automatically.' },
    { key: 'title', label: 'Event Title', required: true, full: true },
    { key: 'slug', label: 'Web address', required: true, help: 'Becomes /events/your-slug' },
    { key: 'category', label: 'Category', type: 'select', default: 'Other', options: (current) => eventCategoryOptions(current) },
    { key: 'summary', label: 'One-line summary', full: true },
    { key: 'description', label: 'Full Description', type: 'textarea', rows: 5, full: true, preview: true },
    { key: 'start_at', label: 'Starts (IST)', type: 'datetime' },
    { key: 'end_at', label: 'Ends (IST)', type: 'datetime', help: 'Event transitions to Past after this time.' },
    { key: 'event_mode', label: 'Event Format', type: 'select', default: 'in_person', options: [
      { value: 'in_person', label: 'In-Person (Campus)' },
      { value: 'virtual', label: 'Virtual (Online / Google Meet)' },
      { value: 'hybrid', label: 'Hybrid (Campus + Online)' }
    ]},
    { key: 'venue', label: 'Venue / Hall (Campus)', nullable: true, placeholder: 'e.g. Block C, Seminar Hall 2' },
    { key: 'join_link', label: 'Join link (Virtual / Meet)', type: 'url', nullable: true, placeholder: 'https://meet.google.com/...' },
    { key: 'speakers', label: 'Speaker(s)', nullable: true, placeholder: 'e.g. Jane Doe (Google), John Smith' },
    { key: 'registration_enabled', label: 'Enable built-in Event Registration Page (/events/register/)', type: 'checkbox', default: true, full: true, help: 'Collects student registrations on-site with instant QR passes. Turn off to route to an external RSVP link instead.' },
    { key: 'max_capacity', label: 'Seat Capacity (optional)', type: 'number', nullable: true, placeholder: 'Unlimited', help: 'Stops registrations automatically once capacity is filled and displays remaining seats.' },
    { key: 'custom_questions_json', label: 'Custom Registration Questions', type: 'custom_questions', full: true },
    { key: 'rsvp_url', label: 'External RSVP Link (optional — gdg.community.dev)', type: 'url', nullable: true, full: true, placeholder: 'https://gdg.community.dev/events/details/...' },
    { key: 'rsvp_platform', label: 'RSVP platform name (shown on flagship card)', nullable: true, full: true, placeholder: 'e.g. Official GDG Bevy Portal (leave empty to hide)' },
    { key: 'banner_url', label: '16:9 Poster Banner URL (Flagship & Cards)', type: 'url', nullable: true, full: true, placeholder: 'Upload below or enter URL' },
    { key: 'accent_color', label: 'Showcase Accent Color', type: 'select', default: 'blue', options: [
      { value: 'blue', label: 'Google Blue (#4285f4)' },
      { value: 'red', label: 'Google Red (#ea4335)' },
      { value: 'yellow', label: 'Google Yellow (#fbbc04)' },
      { value: 'green', label: 'Google Green (#34a853)' }
    ]},
    { key: 'syllabus_url', label: 'Curriculum / Syllabus Link (Programs)', type: 'url', nullable: true, placeholder: 'https://docs.google.com/...' },
    { key: 'discord_channel_url', label: 'Discord Track Channel Link (Programs)', type: 'url', nullable: true, placeholder: 'https://discord.com/channels/...' },
    { key: 'program_milestones_text', label: 'Weekly Milestones (Programs — 1 per line)', type: 'textarea', rows: 3, full: true, placeholder: 'Week 1: Orientation & Git basics\nWeek 2: Cloud IAM & Foundations\nWeek 3: Final Demo Day' },
    { key: 'resource_url', label: 'Post-Event Slides / GitHub / Code Link', type: 'url', nullable: true, placeholder: 'https://github.com/gdgsru/...' },
    { key: 'prerequisites', label: 'Prerequisites & What to Bring (1 per line)', type: 'textarea', rows: 3, full: true, placeholder: 'Laptop & charger\nGoogle account (free tier)\nGit & VS Code installed' },
    { key: 'recap_summary', label: 'Outcome Recap Summary (Completed Events)', type: 'textarea', rows: 3, full: true, placeholder: 'Key outcomes, highlights, and what attendees shipped during this session.' },
    { key: 'attendee_count', label: 'Final Attendee Count (Outcome)', type: 'number', nullable: true, placeholder: 'e.g. 95' },
    { key: 'slides_url', label: 'Slides Deck URL (Outcome)', type: 'url', nullable: true, placeholder: 'https://docs.google.com/presentation/...' },
    { key: 'recording_url', label: 'Recording Video URL (Outcome)', type: 'url', nullable: true, placeholder: 'https://youtube.com/watch?v=...' },
    { key: 'repo_url', label: 'Workshop Code / Repo URL (Outcome)', type: 'url', nullable: true, placeholder: 'https://github.com/gdgsru/...' },
    { key: 'takeaways_text', label: 'Key Takeaways (1 per line — Outcome)', type: 'textarea', rows: 3, full: true, placeholder: 'Deployed a live FastAPI app to Cloud Run\nIntegrated Gemini 2.5 Flash function calling' },
    { key: 'gallery_urls_text', label: 'Event Photo URLs (1 HTTPS URL per line — Outcome)', type: 'textarea', rows: 3, full: true, placeholder: 'https://...' },
    { key: 'calendar_enabled', label: 'Show "+ Add to Google Calendar" button', type: 'checkbox', default: true },
    { key: 'certificates_ready', label: 'Certificates issued — show "Claim Certificate" button', type: 'checkbox', default: false },
    { key: 'pinned_next_session', label: 'Pin as Next Session countdown widget on Home Page', type: 'checkbox' },
    { key: 'status', label: 'Publishing Status', type: 'select', default: 'draft', options: [
      { value: 'draft', label: 'Draft (hidden from public)' },
      { value: 'published', label: 'Published (live on site)' },
      { value: 'cancelled', label: 'Cancelled' },
      { value: 'archived', label: 'Archived' }
    ]}
  ];
  const eventCfg = {
    key: 'events', title: 'Events', table: 'events', titleKey: 'title', order: { col: 'start_at', asc: false }, statuses: ['published', 'draft', 'archived', 'cancelled'],
    lead: 'Flagship events, month-long cohorts, and hands-on workshops. Pinned events show on the home page; flagship events get the top showcase banner.',
    newLabel: 'New event', empty: 'No events yet. Create one to publish it to the chapter calendar.', fields: eventFields,
    load: async (rows) => ({ facts: MC.eventFacts ? await MC.eventFacts(rows) : {} }),
    row: (r, x) => {
      const tierBadge = r.event_tier === 'flagship' ? '<span class="tag" style="background:#4285f4;color:#fff">Flagship</span>' : (r.event_tier === 'program' ? '<span class="tag" style="background:#fbbc04;color:#111">◷ Program</span>' : '');
      const modeBadge = `<span class="tag">${r.event_mode === 'virtual' ? 'Online' : (r.event_mode === 'hybrid' ? 'Hybrid' : 'In-Person')}</span>`;
      const regCount = x.facts[r.id]?.registered || 0;
      const regBadge = regCount > 0 ? `<a href="#/registrations?event=${esc(r.id)}" class="tag blue" title="View registrations">${regCount} registered</a>` : '';
      return `<li class="mc-item"><div class="mc-item-main"><b>${esc(r.title)}</b><small>${esc(r.category || '')} · ${esc(when(r.start_at))}${r.start_at ? ` · ${esc(until(r.start_at))}` : ''}</small><span class="mc-tags">${tierBadge}${modeBadge}${regBadge}${r.pinned_next_session ? '<span class="tag blue">Next session</span>' : ''}<span class="status s-${esc(r.status)}">${esc(r.status)}</span></span></div>${MC.pipeline(r, x.facts[r.id])}<div class="mc-item-actions"><button type="button" class="button-outline" data-edit="${esc(r.id)}">${icon('edit')}Edit</button><a class="mc-icon-btn" href="#/registrations?event=${esc(r.id)}" aria-label="Registrations for ${esc(r.title)}" title="Registrations (${regCount})">${icon('idcard')}</a><button type="button" class="mc-icon-btn" data-dup="${esc(r.id)}" aria-label="Duplicate ${esc(r.title)}" title="Duplicate">${icon('copy')}</button>${r.status === 'published' ? `<a class="mc-icon-btn" href="/events/register/?slug=${esc(r.slug)}" target="_blank" rel="noopener" aria-label="Open registration page" title="Open registration page">${icon('ext')}</a>` : ''}</div></li>`;
    },
    wire: (form, row, d) => {
      form.addEventListener('input', (e) => {
        if (e.target.name === 'title' && !form.elements.slug.dataset.manual && !form.elements.id.value) form.elements.slug.value = slugify(e.target.value);
        if (e.target.name === 'slug') form.elements.slug.dataset.manual = '1';
      });
      form.elements.slug.addEventListener('change', () => { form.elements.slug.value = slugify(form.elements.slug.value); });
      if (form.elements.id.value) form.elements.slug.dataset.manual = '1';

      // Backward compatibility mapping for old speaker/registration_url columns
      if (row) {
        if (!form.elements.speakers.value && row.speaker) form.elements.speakers.value = row.speaker;
        if (!form.elements.rsvp_url.value && row.registration_url) form.elements.rsvp_url.value = row.registration_url;
        if (!form.elements.join_link.value && row.online_url) form.elements.join_link.value = row.online_url;
        if (Array.isArray(row.program_milestones) && row.program_milestones.length) {
          form.elements.program_milestones_text.value = row.program_milestones.map(m => (m.title ? `Week ${m.week || 1}: ${m.title}` : m)).join('\n');
        }
        if (form.elements.takeaways_text && Array.isArray(row.takeaways)) {
          form.elements.takeaways_text.value = row.takeaways.join('\n');
        }
        if (form.elements.gallery_urls_text && Array.isArray(row.gallery_urls)) {
          form.elements.gallery_urls_text.value = row.gallery_urls.join('\n');
        }
      }

      // Wire interactive Custom Registration Questions builder
      const qListEl = $('#mc-q-list', form);
      const qHidden = form.elements.custom_questions_json;
      const addQBtn = $('#mc-add-question', form);
      let questions = Array.isArray(row?.custom_questions)
        ? row.custom_questions.map((q, i) => ({
            id: q.id || `q_${i + 1}`,
            label: q.label || '',
            type: q.type || 'text',
            required: !!q.required,
            placeholder: q.placeholder || '',
            options: Array.isArray(q.options) ? q.options.join(', ') : (q.options || '')
          }))
        : [];

      const syncQHidden = () => {
        if (!qHidden) return;
        const clean = questions
          .filter((q) => String(q.label || '').trim())
          .map((q, idx) => ({
            id: q.id || `q_${idx + 1}`,
            label: String(q.label).trim(),
            type: q.type || 'text',
            required: !!q.required,
            placeholder: String(q.placeholder || '').trim(),
            options: q.type === 'select'
              ? String(q.options || '').split(',').map((o) => o.trim()).filter(Boolean)
              : []
          }));
        qHidden.value = JSON.stringify(clean);
      };

      const renderQBuilder = () => {
        if (!qListEl) return;
        syncQHidden();
        if (!questions.length) {
          qListEl.innerHTML = '<div class="mc-q-empty">No extra questions added. Click <b>Add question</b> to ask for Branch, Year, GitHub URL, T-shirt size, etc.</div>';
          return;
        }
        qListEl.innerHTML = questions.map((q, i) => `
          <div class="mc-q-item" data-qi="${i}">
            <div class="mc-q-item-top">
              <input type="text" class="mc-q-label" data-qk="label" value="${esc(q.label)}" placeholder="Question label (e.g. Branch &amp; Year)">
              <select class="mc-q-type" data-qk="type">
                <option value="text" ${q.type === 'text' ? 'selected' : ''}>Short text</option>
                <option value="textarea" ${q.type === 'textarea' ? 'selected' : ''}>Long answer</option>
                <option value="select" ${q.type === 'select' ? 'selected' : ''}>Dropdown</option>
                <option value="checkbox" ${q.type === 'checkbox' ? 'selected' : ''}>Checkbox</option>
              </select>
              <label class="mc-q-req"><input type="checkbox" data-qk="required" ${q.required ? 'checked' : ''}> Required</label>
              <button type="button" class="mc-q-del" data-qdel="${i}" title="Remove question" aria-label="Remove question">×</button>
            </div>
            ${q.type === 'select'
              ? `<input type="text" class="mc-q-extra" data-qk="options" value="${esc(q.options)}" placeholder="Comma-separated options (e.g. CSE, ECE, AI &amp; DS, IT)">`
              : (q.type !== 'checkbox' ? `<input type="text" class="mc-q-extra" data-qk="placeholder" value="${esc(q.placeholder)}" placeholder="Optional input placeholder (e.g. e.g. 2nd Year · CSE)">` : '')
            }
          </div>
        `).join('');
      };

      if (qListEl) {
        renderQBuilder();
        addQBtn?.addEventListener('click', () => {
          questions.push({
            id: `q_${Date.now().toString(36).slice(-5)}`,
            label: '',
            type: 'text',
            required: false,
            placeholder: '',
            options: ''
          });
          renderQBuilder();
          const lastInp = qListEl.querySelector(`.mc-q-item[data-qi="${questions.length - 1}"] .mc-q-label`);
          lastInp?.focus();
        });
        qListEl.addEventListener('input', (e) => {
          const item = e.target.closest('.mc-q-item');
          const key = e.target.dataset.qk;
          if (!item || !key) return;
          const idx = Number(item.dataset.qi);
          questions[idx][key] = e.target.value;
          syncQHidden();
        });
        qListEl.addEventListener('change', (e) => {
          const item = e.target.closest('.mc-q-item');
          const key = e.target.dataset.qk;
          if (!item || !key) return;
          const idx = Number(item.dataset.qi);
          questions[idx][key] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
          if (key === 'type') renderQBuilder();
          else syncQHidden();
        });
        qListEl.addEventListener('click', (e) => {
          const del = e.target.closest('[data-qdel]');
          if (!del) return;
          questions.splice(Number(del.dataset.qdel), 1);
          renderQBuilder();
        });
      }

      // Attach direct poster banner upload
      attachImageUpload(form.elements.banner_url, { folder: 'event-banners', prefix: form.elements.title?.value || 'banner', label: 'Upload 16:9 poster banner', d });

      // Dynamic field visibility according to selected Tier & registration toggle
      const updateTierVisibility = () => {
        const tier = form.elements.event_tier?.value || 'standard';
        const isFlagship = tier === 'flagship';
        const isProgram = tier === 'program';

        const toggle = (el, show) => {
          const container = el?.closest('label') || el?.closest('.mc-studio-field') || el?.closest('.mc-field');
          if (container) container.style.display = show ? '' : 'none';
        };

        // Flagship-only fields
        toggle(form.elements.accent_color, isFlagship);

        // Program-only fields
        toggle(form.elements.syllabus_url, isProgram);
        toggle(form.elements.discord_channel_url, isProgram);
        toggle(form.elements.program_milestones_text, isProgram);

        // Built-in registration fields
        const regOn = form.elements.registration_enabled ? !!form.elements.registration_enabled.checked : true;
        toggle(form.elements.max_capacity, regOn);
        const cqField = form.querySelector('[data-field="custom_questions"]');
        if (cqField) cqField.style.display = regOn ? '' : 'none';
      };

      form.elements.event_tier?.addEventListener('change', updateTierVisibility);
      form.elements.registration_enabled?.addEventListener('change', updateTierVisibility);
      updateTierVisibility();
    },
    before: async (f, id) => {
      // Keep legacy columns populated so any third-party script stays functional
      if (f.speakers) f.speaker = f.speakers;
      if (f.rsvp_url) f.registration_url = f.rsvp_url;
      if (f.join_link) f.online_url = f.join_link;

      // Parse custom registration questions JSON
      if (f.custom_questions_json !== undefined) {
        try {
          const parsed = JSON.parse(f.custom_questions_json || '[]');
          f.custom_questions = Array.isArray(parsed) ? parsed : [];
        } catch {
          f.custom_questions = [];
        }
        delete f.custom_questions_json;
      }

      // Parse outcome takeaways & gallery URLs (Phase 2)
      if (f.takeaways_text !== undefined) {
        f.takeaways = String(f.takeaways_text || '').split('\n').map((l) => l.trim()).filter(Boolean);
        delete f.takeaways_text;
      }
      if (f.gallery_urls_text !== undefined) {
        f.gallery_urls = String(f.gallery_urls_text || '').split('\n').map((l) => l.trim()).filter((u) => /^https?:\/\//i.test(u));
        delete f.gallery_urls_text;
      }

      if (f.max_capacity != null && f.max_capacity <= 0) {
        f.max_capacity = null;
      }

      // Parse program milestones text into JSON
      if (f.program_milestones_text !== undefined) {
        const lines = String(f.program_milestones_text || '').split('\n').map(l => l.trim()).filter(Boolean);
        f.program_milestones = lines.map((line, idx) => ({ week: idx + 1, title: line.replace(/^Week\s*\d+\s*:\s*/i, '') }));
        delete f.program_milestones_text;
      }

      if (f.event_tier === 'flagship') f.featured = true;
      else f.featured = false;

      if (f.pinned_next_session && f.status === 'published') {
        let un = sb().from('events').update({ pinned_next_session: false }).eq('pinned_next_session', true).eq('status', 'published');
        if (id) un = un.neq('id', id);
        const ur = await un;
        if (ur.error) return authErrorText(ur.error);
      }
      if (f.status !== 'published') f.pinned_next_session = false;
    },
    duplicate: async (r) => {
      const { id, created_at, updated_at, timezone, ...rest } = r;
      const slug = `${r.slug}-copy-${Date.now().toString(36).slice(-4)}`;
      const res = await sb().from('events').insert({ ...rest, title: `${r.title} (copy)`, slug, status: 'draft', featured: false, pinned_next_session: false });
      if (res.error) return toast(authErrorText(res.error)); await audit('create', 'events', slug); toast('Duplicated as a draft.', true);
    }
  };

  /* Helper for direct image uploads in entity drawers */
  function attachImageUpload(inputEl, options = {}) {
    if (!inputEl) return;
    const { folder = 'site-assets', prefix = 'asset', label = 'Upload image', d } = options;
    const parentLabel = inputEl.closest('label') || inputEl.closest('.mc-studio-field');
    if (!parentLabel || parentLabel.querySelector('.mc-img-upload-bar')) return;
    
    const wrapper = document.createElement('div');
    wrapper.className = 'mc-img-upload-bar';
    wrapper.innerHTML = `
      <input type="file" accept="image/png,image/jpeg,image/webp" style="display:none">
      <button type="button" class="button-outline mc-btn-upload">${icon('upload')}${esc(label)}</button>
      <div class="mc-field-img-thumb" ${inputEl.value && safeUrl(inputEl.value) ? '' : 'hidden'}>
        ${inputEl.value && safeUrl(inputEl.value) ? `<img src="${esc(safeUrl(inputEl.value))}" alt="preview">` : ''}
      </div>
    `;
    parentLabel.appendChild(wrapper);
    
    const fileInp = wrapper.querySelector('input[type="file"]');
    const uploadBtn = wrapper.querySelector('.mc-btn-upload');
    const thumbBox = wrapper.querySelector('.mc-field-img-thumb');
    
    uploadBtn.onclick = () => fileInp.click();
    fileInp.onchange = async () => {
      const rawFile = fileInp.files?.[0];
      if (!rawFile) return;
      if (rawFile.size > 20 * 1024 * 1024) return toast('Image must be 20 MB or smaller.');
      const oldHtml = uploadBtn.innerHTML;
      uploadBtn.disabled = true; uploadBtn.textContent = 'Optimizing…';
      try {
        const file = (MC.optimizeImageForWeb ? await MC.optimizeImageForWeb(rawFile, { maxWidth: 1600, maxHeight: 1200, quality: 0.85 }) : rawFile);
        uploadBtn.textContent = 'Uploading…';
        const ext = file.name.split('.').pop().toLowerCase() || 'webp';
        const cleanPrefix = slugify(prefix || 'asset') || 'asset';
        const path = `${folder}/${cleanPrefix}-${Date.now().toString(36)}.${ext}`;
        const up = await MC.uploadStorage('site-assets', path, file, { isPublic: true, contentType: file.type });
        inputEl.value = up.publicUrl;
        d?.markDirty?.();
        thumbBox.innerHTML = `<img src="${esc(up.publicUrl)}" alt="preview">`;
        thumbBox.hidden = false;
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
        const savedKb = Math.round((rawFile.size - file.size) / 1024);
        toast(savedKb > 40 ? `Optimized by ${savedKb} KB and uploaded!` : 'Image uploaded and linked.', true);
      } catch (err) {
        toast(authErrorText(err));
      } finally {
        uploadBtn.disabled = false; uploadBtn.innerHTML = oldHtml; fileInp.value = '';
      }
    };
    
    inputEl.addEventListener('input', () => {
      const u = inputEl.value.trim();
      if (safeUrl(u)) {
        thumbBox.innerHTML = `<img src="${esc(safeUrl(u))}" alt="preview">`;
        thumbBox.hidden = false;
        inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        thumbBox.hidden = true;
      }
    });
  }

  /* ---------------- Blog ---------------- */
  let blogSeries = [];
  async function loadBlogSeries() {
    try {
      const r = await sb().from('blog_series').select('id,title,status,color,slug').order('sort_order');
      if (!r.error && Array.isArray(r.data)) {
        blogSeries = r.data;
        return;
      }
    } catch (e) {}
    blogSeries = DEFAULT_SERIES.map((s) => ({ ...s }));
  }
  async function loadSeriesPostCounts() {
    const counts = {};
    try {
      const r = await sb().from('blog_entries').select('series_id');
      if (!r.error && Array.isArray(r.data)) {
        r.data.forEach((p) => { const k = p.series_id || '__none__'; counts[k] = (counts[k] || 0) + 1; });
      }
    } catch {}
    return counts;
  }
  const seriesOptions = (current) => [{ value: '', label: 'No series' }].concat(
    blogSeries.filter((x) => x.status === 'published' || x.id === current)
      .map((x) => ({ value: x.id, label: x.status === 'published' ? x.title : `${x.title} (${x.status})` })));

  const seriesCfg = {
    key: 'blog-series', title: 'Blog Series', table: 'blog_series', defaults: DEFAULT_SERIES, titleKey: 'title', order: { col: 'sort_order' }, statuses: ['published', 'draft', 'archived'],
    lead: 'Series group articles into collections on /blog/. Choose which series appear on the Home page too — posts stay synced automatically.',
    newLabel: 'New series', empty: 'No series yet. Create the first one.',
    load: async () => {
      const [postCounts, hsRes] = await Promise.all([
        loadSeriesPostCounts(),
        sb().from('site_settings').select('value').eq('key', 'home_blog_series').maybeSingle().then((r) => r, () => ({ data: null }))
      ]);
      let raw = hsRes?.data?.value;
      if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = []; } }
      const homeSeriesIds = Array.isArray(raw) ? raw.map(String).filter(Boolean) : [];
      return { postCounts, homeSeriesIds };
    },
    row: (r, extra) => {
      const tone = { b: 'blue', g: 'green', y: 'yellow', r: 'red' }[r.color] || 'blue';
      const n = (extra && extra.postCounts && extra.postCounts[r.id]) || 0;
      const homeIds = (extra && Array.isArray(extra.homeSeriesIds)) ? extra.homeSeriesIds : [];
      const onHome = homeIds.includes(r.id);
      return `<li class="mc-item"><div class="mc-item-main"><b>${esc(r.title)}</b><small>${esc(r.description || 'No description')}</small><span class="mc-tags"><span class="tag ${tone}">${n} ${n === 1 ? 'post' : 'posts'}</span><span class="tag">/${esc(r.slug || '')}</span><span class="status s-${esc(r.status)}">${esc(r.status)}</span></span></div><div class="mc-item-actions"><button type="button" class="${onHome ? 'mc-home-pin-btn is-on' : 'button-outline mc-home-pin-btn'}" data-toggle-home-series="${esc(r.id)}" aria-pressed="${onHome}" title="Show or hide this series on the Home page">${onHome ? `${icon('check')}<span>On Home</span>` : `${icon('plus')}<span>Show on Home</span>`}</button><a class="button-outline" href="#/blog?series=${encodeURIComponent(r.id)}">View posts</a><button type="button" class="button-outline" data-edit="${esc(r.id)}">${icon('edit')}Edit</button></div></li>`;
    },
    fields: [
      { key: 'title', label: 'Series name', required: true, full: true },
      { key: 'slug', label: 'Link name', required: true, placeholder: 'build-logs', help: 'Lowercase letters, numbers and hyphens only.' },
      { key: 'description', label: 'What this series covers', type: 'textarea', full: true, preview: true, rows: 4 },
      { key: 'color', label: 'Colour', type: 'select', default: 'b', options: [{ value: 'b', label: 'Blue' }, { value: 'g', label: 'Green' }, { value: 'y', label: 'Yellow' }, { value: 'r', label: 'Red' }] },
      { key: 'status', label: 'Status', type: 'select', default: 'published', options: STATUS },
      { key: 'sort_order', label: 'Display order', type: 'number', default: 0, help: 'Lower numbers come first.' }
    ]
  };

  const blogCfg = {
    key: 'blog', title: 'Blog Posts', table: 'blog_entries', defaults: DEFAULT_BLOGS, titleKey: 'title', order: { col: 'sort_order' }, statuses: ['published', 'draft', 'archived'],
    lead: 'Write and publish native articles right on GDG SRU using Markdown — or optionally attach an external cross-post URL.',
    newLabel: 'New blog post', empty: 'No posts yet. Write your first native article or paste a link to import metadata.',
    fields: [
      { key: 'title', label: 'Article title', required: true, full: true },
      { key: 'slug', label: 'URL slug (auto-generated from title)', placeholder: 'e.g. building-rag-with-gemini', help: 'Opens natively at /blog/post.html?slug=...' },
      { key: 'author', label: 'Author' },
      { key: 'category', label: 'Category' },
      { key: 'series_id', label: 'Parent Series', type: 'select', nullable: true, help: 'Select the parent series this article belongs to.', options: (current) => seriesOptions(current) },
      { key: 'description', label: 'Short summary / excerpt', type: 'textarea', full: true, rows: 3, help: 'Shown on cards and below the headline.' },
      { key: 'body_md', label: 'Full Article (Markdown)', type: 'textarea', full: true, preview: true, rows: 14, placeholder: 'Write your full story here...\n\n## Heading\n\nUse **bold**, `inline code`, fenced ```code``` blocks, lists, and > quotes.' },
      { key: 'external_url', label: 'External source / cross-post URL (optional)', type: 'url', nullable: true, full: true, placeholder: 'https:// (optional — leave blank for native GDG SRU posts)' },
      { key: 'reading_time_min', label: 'Reading time (minutes, optional)', type: 'number', nullable: true, placeholder: 'Auto-calculated if blank' },
      { key: 'image_url', label: 'Cover image link', type: 'url', nullable: true, full: true, placeholder: 'https://' },
      { key: 'status', label: 'Status', type: 'select', default: 'draft', options: STATUS },
      { key: 'sort_order', label: 'Display order', type: 'number', default: 0, help: 'Lower numbers come first.' },
      { key: 'featured', label: 'Featured', type: 'checkbox' }
    ],
    row: (r) => {
      const sObj = blogSeries.find((s) => s.id === r.series_id);
      const sTag = sObj ? `<span class="tag ${sObj.color ? ({b:'blue',g:'green',y:'yellow',r:'red'}[sObj.color]||'blue') : 'blue'}">↳ ${esc(sObj.title)}</span>` : '<span class="tag">Standalone</span>';
      const modeTag = r.body_md ? '<span class="tag green">Native article</span>' : (safeUrl(r.external_url) ? '<span class="tag">External link</span>' : '');
      const readSlug = r.slug || r.id;
      return `<li class="mc-item">${safeUrl(r.image_url) ? `<div class="mc-item-thumb"><img src="${esc(safeUrl(r.image_url))}" alt="" loading="lazy"></div>` : ''}<div class="mc-item-main"><b>${esc(r.title)}</b><small>${esc(r.author || 'No author')} · ${esc(r.category || 'No category')}</small><span class="mc-tags">${sTag}${modeTag}${r.featured ? '<span class="tag">Featured</span>' : ''}<span class="status s-${esc(r.status)}">${esc(r.status)}</span></span></div><div class="mc-item-actions"><button type="button" class="button-outline" data-edit="${esc(r.id)}">${icon('edit')}Edit</button>${r.status === 'published' ? `<a class="mc-icon-btn" href="/blog/post.html?slug=${esc(encodeURIComponent(readSlug))}" target="_blank" rel="noopener" aria-label="Read on site" title="Read on GDG SRU">${icon('ext')}</a>` : ''}</div></li>`;
    },
    validate: (f) => {
      const hasBody = !!String(f.body_md || '').trim();
      const hasUrl = !!String(f.external_url || '').trim();
      if (!hasBody && !hasUrl) return 'Write the full article in Markdown OR provide an optional external link.';
      if (hasUrl && !safeUrl(f.external_url)) return 'External URL must begin with http:// or https://.';
      return '';
    },
    before: (f) => {
      if (!f.slug && f.title) f.slug = slugify(f.title);
      else if (f.slug) f.slug = slugify(f.slug);
      if (f.body_md && !f.reading_time_min) {
        const words = String(f.body_md).trim().split(/\s+/).filter(Boolean).length;
        f.reading_time_min = Math.max(1, Math.min(180, Math.round(words / 200)));
      }
      if (f.status === 'published' && !f.published_at) f.published_at = new Date().toISOString();
      if (!f.external_url) f.external_url = null;
      return '';
    },
    wire: (form, row, d) => {
      form.addEventListener('input', (e) => {
        if (e.target.name === 'title' && form.elements.slug && !form.elements.slug.dataset.manual && !form.elements.id?.value) {
          form.elements.slug.value = slugify(e.target.value);
        }
        if (e.target.name === 'slug' && form.elements.slug) form.elements.slug.dataset.manual = '1';
      });
      if (form.elements.id?.value && form.elements.slug) form.elements.slug.dataset.manual = '1';
      const url = form.elements.external_url;
      const parentField = url.closest('.mc-studio-field') || url.closest('label') || url.parentElement;
      let b = form.querySelector('#mc-btn-fetch') || form.querySelector('.mc-btn-fetch');
      if (!b && parentField) {
        b = document.createElement('button');
        b.type = 'button';
        b.className = 'mc-btn-fetch';
        b.innerHTML = `${icon('cloud')}<span>Fetch article details</span>`;
        parentField.appendChild(b);
      }
      if (b) {
        b.addEventListener('click', async () => {
          const u = url.value.trim();
          if (!safeUrl(u)) return toast('Paste a valid https:// article link first.');
          const oldHtml = b.innerHTML;
          b.disabled = true;
          b.innerHTML = `${icon('cloud')}<span>Fetching…</span>`;
          const { data, error } = await sb().functions.invoke('fetch-blog-metadata', { body: { url: u } });
          b.disabled = false;
          b.innerHTML = oldHtml;
          if (error || data?.error) return toast(data?.error || 'Details could not be fetched. You can type them in.');
          let n = 0;
          ['title', 'author', 'description', 'image_url', 'category'].forEach((k) => {
            const el = form.elements[k], val = String(data?.[k] || '').trim();
            if (el && val && !el.value.trim()) {
              el.value = val;
              n++;
              if (k === 'title' && el.tagName === 'TEXTAREA') {
                el.style.height = 'auto';
                el.style.height = Math.max(44, el.scrollHeight) + 'px';
              }
            }
          });
          if (n) {
            d?.markDirty?.();
            const prev = $('#f-description-preview', form);
            if (prev && !prev.hidden) prev.innerHTML = MC.renderMarkdown(form.elements.description.value);
            form.dispatchEvent(new Event('input', { bubbles: true }));
          }
          toast(n ? `Filled ${n} field${n === 1 ? '' : 's'}. Review them before saving.` : 'Nothing new to fill. Existing fields were kept.', true);
        });
      }
      attachImageUpload(form.elements.image_url, { folder: 'blog', prefix: form.elements.title?.value || 'article', label: 'Upload preview image', d });
    }
  };

  /* ---------------- Resources ---------------- */
  const RT = ['link', 'presentation', 'video', 'notes', 'pdf', 'file', 'other'].map((v) => ({ value: v, label: v[0].toUpperCase() + v.slice(1) }));
  const resCfg = {
    key: 'resources', title: 'Resource Hub', table: 'resources', defaults: DEFAULT_RESOURCES, titleKey: 'title', order: { col: 'sort_order' }, statuses: ['published', 'draft', 'hidden', 'archived'],
    lead: 'Two shelves on one page: free resources from around the web, and the GDG SRU library of event materials.',
    newLabel: 'New resource', empty: 'No resources yet.',
    fields: [
      { key: 'kind', label: 'Shelf', type: 'select', default: 'external', options: [{ value: 'external', label: 'Free resources' }, { value: 'gdg', label: 'GDG SRU library' }] },
      { key: 'title', label: 'Title', required: true }, { key: 'description', label: 'Description', type: 'textarea', full: true, preview: true, rows: 5 },
      { key: 'category', label: 'Category' }, { key: 'resource_type', label: 'Material type', type: 'select', default: 'link', options: RT },
      { key: 'destination_url', label: 'Resource link', type: 'url', nullable: true, full: true, placeholder: 'https://' },
      { key: 'image_url', label: 'Logo or image link', type: 'url', nullable: true, full: true, placeholder: 'https://' },
      { key: 'access_type', label: 'Access', type: 'select', default: 'free', options: [{ value: 'free', label: 'Free' }, { value: 'free_tier', label: 'Free tier' }, { value: 'student_access', label: 'Student access' }, { value: 'restricted', label: 'Restricted' }] },
      { key: 'status', label: 'Visibility', type: 'select', default: 'draft', options: [...STATUS, { value: 'hidden', label: 'Hidden' }] },
      { key: 'limitations', label: 'Limits and usage notes', type: 'textarea', full: true, preview: true, rows: 4 }, { key: 'eligibility', label: 'Who is eligible', type: 'textarea', full: true, preview: true, rows: 4 },
      { key: 'review_status', label: 'Freshness status', type: 'select', default: 'verified', options: [{ value: 'verified', label: 'Verified (fresh)' }, { value: 'needs_review', label: 'Needs review' }, { value: 'outdated', label: 'Outdated' }] },
      { key: 'last_verified_at', label: 'Last verified date (optional)', type: 'date', nullable: true },
      { key: 'sort_order', label: 'Display order', type: 'number', default: 0 }, { key: 'featured', label: 'Featured', type: 'checkbox' }
    ],
    row: (r) => {
      const fStatus = r.review_status === 'outdated' ? '<span class="status s-cancelled">Outdated</span>' : (r.review_status === 'needs_review' ? '<span class="tag" style="background:rgba(251,188,4,.22);color:#7a4f00">Needs review</span>' : (r.last_verified_at ? `<span class="tag" style="background:rgba(52,168,83,.15);color:#137333">Verified ${esc(String(r.last_verified_at).slice(0, 10))}</span>` : ''));
      return `<li class="mc-item">${safeUrl(r.image_url) ? `<div class="mc-item-thumb"><img src="${esc(safeUrl(r.image_url))}" alt="" loading="lazy"></div>` : ''}<div class="mc-item-main"><b>${esc(r.title)}</b><small>${r.kind === 'gdg' ? 'GDG SRU library' : 'Free resources'} · ${esc(r.category || r.resource_type || '')}</small><span class="mc-tags">${r.featured ? '<span class="tag">Featured</span>' : ''}<span class="tag blue">${esc(r.resource_type || 'material')}</span>${fStatus}<span class="status s-${esc(r.status)}">${esc(r.status)}</span></span></div><div class="mc-item-actions"><button type="button" class="button-outline" data-edit="${esc(r.id)}">${icon('edit')}Edit</button>${safeUrl(r.destination_url) ? `<a class="mc-icon-btn" href="${esc(safeUrl(r.destination_url))}" target="_blank" rel="noopener" aria-label="Open resource" title="Open resource">${icon('ext')}</a>` : ''}</div></li>`;
    },
    validate: (f) => f.destination_url && !safeUrl(f.destination_url) ? 'Enter a valid resource link.' : '',
    drawerExtra: () => `<div class="mc-upload full"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px"><div><h3 style="margin:0">Freshness Check</h3><p class="muted small" style="margin:2px 0 0">Mark this resource link verified today so students see a fresh green badge.</p></div><button type="button" class="button-outline" id="res-verify-today">${icon('check')}Mark verified today</button></div><hr style="border:0;border-top:1px solid var(--ln);margin:12px 0"><h3>Attach a file</h3><p class="muted small">PDF, PPT/PPTX, TXT, MP4, WebM or ZIP up to 50 MB. Uploaded files are public to anyone with the link, so never upload private lists or restricted material.</p><input type="file" id="res-file" accept="application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,video/mp4,video/webm,application/zip"><button type="button" class="button-outline" id="res-upload">${icon('upload')}Upload and use as the link</button></div>`,
    before: async (f) => {
      if (f.last_verified_at && /^\d{4}-\d{2}-\d{2}$/.test(String(f.last_verified_at))) {
        f.last_verified_at = `${f.last_verified_at}T12:00:00.000Z`;
      }
      return f;
    },
    wire: (form, row, d) => {
      if (row?.last_verified_at && form.elements.last_verified_at) {
        form.elements.last_verified_at.value = String(row.last_verified_at).slice(0, 10);
      }
      $('#res-verify-today')?.addEventListener('click', () => {
        if (form.elements.review_status) form.elements.review_status.value = 'verified';
        if (form.elements.last_verified_at) form.elements.last_verified_at.value = new Date().toISOString().slice(0, 10);
        d?.markDirty?.();
        toast('Marked verified for today. Click Save to apply.', true);
      });
      attachImageUpload(form.elements.image_url, { folder: 'resources', prefix: form.elements.title?.value || 'resource', label: 'Upload logo or thumbnail', d });
      const btn = $('#res-upload'); if (!btn) return;
      btn.addEventListener('click', async () => {
        const file = $('#res-file').files?.[0]; if (!file) return toast('Choose a file first.');
        const types = { 'application/pdf': 'pdf', 'application/vnd.ms-powerpoint': 'presentation', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'presentation', 'video/mp4': 'video', 'video/webm': 'video', 'text/plain': 'notes', 'application/zip': 'file' };
        if (file.size > 50 * 1024 * 1024) return toast('Choose a file smaller than 50 MB.');
        if (!types[file.type]) return toast('This file type is not allowed. Use PDF, PPT/PPTX, TXT, MP4, WebM or ZIP.');
        btn.disabled = true;
        const folder = row?.id || ('new-' + Date.now().toString(36));
        const name = String(file.name || 'resource').replace(/[^a-zA-Z0-9._-]+/g, '-').slice(-100);
        const path = `${folder}/${Date.now()}-${name}`;
        try {
          const up = await MC.uploadStorage('resource-files', path, file, { isPublic: true, contentType: file.type });
          const url = up.publicUrl;
          form.elements.destination_url.value = url;
          if (form.elements.resource_type) form.elements.resource_type.value = types[file.type];
          if (row?.id) {
            const saved = await sb().from('resources').update({ destination_url: url, resource_type: types[file.type] }).eq('id', row.id);
            if (saved.error) throw saved.error;
            await audit('upload_resource', 'resources', row.id);
          }
          d?.markDirty?.();
          toast('File uploaded and linked.', true);
        } catch (e) {
          toast(authErrorText(e) || 'Failed to upload resource file.');
        } finally {
          btn.disabled = false;
        }
      });
    }
  };

  /* ---------------- Projects Showcase ---------------- */
  let cachedEventsForProjects = [];
  async function loadEventsForProjects() {
    try {
      const r = await sb().from('events').select('id,title').order('start_at', { ascending: false }).limit(100);
      if (!r.error && Array.isArray(r.data)) cachedEventsForProjects = r.data;
    } catch {}
  }
  const projCfg = {
    key: 'projects', title: 'Projects', table: 'projects', titleKey: 'title', order: { col: 'sort_order' }, statuses: ['published', 'draft', 'archived'],
    lead: 'Student-built apps, hackathon winners, and open-source tools displayed on /projects/ and cross-linked onto completed event Outcome pages.',
    newLabel: 'New project', empty: 'No projects yet. Run migration 20261221120000_phase2_features.sql in Supabase if the table is missing, then add your first project.',
    fields: [
      { key: 'title', label: 'Project Title', required: true, full: true },
      { key: 'slug', label: 'Slug (URL identifier)', required: true, help: 'Lowercase letters, numbers, and hyphens only.' },
      { key: 'team_names', label: 'Builder / Team Names', nullable: true, placeholder: 'e.g. Asha Rao, Rahul Verma' },
      { key: 'event_id', label: 'Linked Event (optional)', type: 'select', nullable: true, options: () => [{ value: '', label: 'None / Independent project' }, ...cachedEventsForProjects.map((e) => ({ value: e.id, label: e.title }))] },
      { key: 'summary', label: 'One-line Summary', full: true, placeholder: 'Short description shown on the project card.' },
      { key: 'description', label: 'Full Description', type: 'textarea', rows: 4, full: true, preview: true },
      { key: 'tech_stack_text', label: 'Tech Stack (comma-separated)', full: true, placeholder: 'e.g. Gemini API, Cloud Run, Next.js, Supabase' },
      { key: 'demo_url', label: 'Live Demo URL', type: 'url', nullable: true, placeholder: 'https://' },
      { key: 'repo_url', label: 'GitHub Repo URL', type: 'url', nullable: true, placeholder: 'https://github.com/...' },
      { key: 'cover_url', label: 'Cover Image URL', type: 'url', nullable: true, full: true, placeholder: 'Upload below or enter HTTPS URL' },
      { key: 'accent_color', label: 'Accent Color', type: 'select', default: 'blue', options: [
        { value: 'blue', label: 'Google Blue' }, { value: 'green', label: 'Google Green' },
        { value: 'yellow', label: 'Google Yellow' }, { value: 'red', label: 'Google Red' }
      ]},
      { key: 'sort_order', label: 'Display Order', type: 'number', default: 0 },
      { key: 'featured', label: 'Featured on /projects/', type: 'checkbox' },
      { key: 'status', label: 'Status', type: 'select', default: 'draft', options: STATUS }
    ],
    row: (r) => {
      const stack = Array.isArray(r.tech_stack) ? r.tech_stack.slice(0, 3).join(', ') : '';
      return `<li class="mc-item">${safeUrl(r.cover_url) ? `<div class="mc-item-thumb"><img src="${esc(safeUrl(r.cover_url))}" alt="" loading="lazy"></div>` : ''}<div class="mc-item-main"><b>${esc(r.title)}</b><small>${esc(r.team_names || 'GDG SRU Community')}${stack ? ` · ${esc(stack)}` : ''}</small><span class="mc-tags">${r.featured ? '<span class="tag">Featured</span>' : ''}<span class="status s-${esc(r.status)}">${esc(r.status)}</span></span></div><div class="mc-item-actions"><button type="button" class="button-outline" data-edit="${esc(r.id)}">${icon('edit')}Edit</button>${safeUrl(r.demo_url) ? `<a class="mc-icon-btn" href="${esc(safeUrl(r.demo_url))}" target="_blank" rel="noopener" aria-label="Open demo" title="Open demo">${icon('ext')}</a>` : ''}</div></li>`;
    },
    before: async (f) => {
      if (f.tech_stack_text !== undefined) {
        f.tech_stack = String(f.tech_stack_text || '').split(',').map((x) => x.trim()).filter(Boolean);
        delete f.tech_stack_text;
      }
      if (!f.event_id) f.event_id = null;
      return f;
    },
    wire: (form, row, d) => {
      form.addEventListener('input', (e) => {
        if (e.target.name === 'title' && !form.elements.slug.dataset.manual && !form.elements.id.value) form.elements.slug.value = slugify(e.target.value);
        if (e.target.name === 'slug') form.elements.slug.dataset.manual = '1';
      });
      if (form.elements.id.value) form.elements.slug.dataset.manual = '1';
      if (row && Array.isArray(row.tech_stack) && form.elements.tech_stack_text) {
        form.elements.tech_stack_text.value = row.tech_stack.join(', ');
      }
      attachImageUpload(form.elements.cover_url, { folder: 'projects', prefix: form.elements.title?.value || 'project', label: 'Upload project cover', d });
    }
  };

  MC.pages.events = async (r) => { await loadEventCategories(); return entityPage(r, eventCfg); };
  MC.pages.blog = async (r) => { await loadBlogSeries(); return entityPage(r, blogCfg); };
  MC.pages['blog-series'] = (r) => entityPage(r, seriesCfg);
  MC.pages.projects = async (r) => { await loadEventsForProjects(); return entityPage(r, projCfg); };
  MC.pages.resources = (r) => entityPage(r, resCfg);
})();
