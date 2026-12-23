/* GDG SRU · Native Editorial Blog Reader (/post.html?slug=...)
 * Renders full Markdown blog articles directly on GDG SRU with strict XSS escaping,
 * auto Table of Contents, code copy buttons, reading progress bar, prev/next series links,
 * and graceful fallback for legacy external-only posts.
 */
(() => {
  'use strict';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const safeUrl = (v) => {
    const s = String(v || '').trim();
    if (!s) return '';
    if (s.startsWith('/') || s.startsWith('#')) return s;
    try {
      const u = new URL(s);
      return ['https:', 'http:'].includes(u.protocol) ? u.href : '';
    } catch {
      return '';
    }
  };

  const slugify = (s) => String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

  const initials = (name) => {
    const parts = String(name || 'G').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] || 'G') + (parts[1]?.[0] || '')).toUpperCase();
  };

  const estimateMinutes = (text) => {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 200));
  };

  const fmtDate = (iso) => {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso));
    } catch {
      return '';
    }
  };

  /* ---------- Safe Starter Articles (matches SEED_BLOG_ENTRIES if DB offline) ---------- */
  const SEED_POSTS = [
    {
      id: '22222222-2222-2222-2222-222222222201',
      slug: 'architecting-gdg-sru',
      series_id: '11111111-1111-1111-1111-111111111101',
      title: 'Architecting GDG SRU: From Zero to Cloudflare & Supabase',
      description: 'How we designed the modern platform, real-time leaderboard, and service worker shell.',
      author: 'Narayan Bora',
      category: 'Architecture',
      external_url: 'https://github.com/gdgsru',
      reading_time_min: 6,
      published_at: '2026-12-01T10:00:00Z',
      body_md: `Running a university developer chapter means handling sharp bursts of traffic. Most days a handful of students browse past workshops or learning links; on launch day or hackathon morning, hundreds of students open the site at the exact same second on shaky lecture-hall Wi-Fi to RSVP, pull up a QR boarding pass, or claim a certificate.

We wanted a stack that stays fast under spikes, costs next to nothing to run, and lets student organizers update content without touching Git or begging someone to redeploy. Here is the exact architecture behind \`gdgsru.pages.dev\`.

## Why Static Pages + Supabase?

Instead of maintaining a 24/7 application server, we split the platform cleanly into two halves:

- **Static edge delivery on Cloudflare Pages** (\`cloudflare-pages-site/\`): Every public route ships as plain HTML, CSS, and vanilla JavaScript with strict security headers in \`_headers\` and clean URL rewrites in \`_redirects\`.
- **Managed Postgres & APIs on Supabase**: All dynamic chapter state—events, registrations, certificates, blog posts, projects, resource links, and leaderboard scores—lives in Postgres protected by Row-Level Security (RLS).

> If Supabase is briefly slow or campus Wi-Fi drops, static page shells still load immediately from the edge and service worker cache.

## Public Views Over Raw Tables

Public visitors never query admin tables directly. Instead, every public screen reads from a dedicated read-only view declared with \`security_invoker = true\`:

- \`public_event_list\` — published events, seat limits, prerequisites, and outcome recaps
- \`public_blog_list\` — published series stories and native Markdown articles
- \`public_team_list\` — leadership, advisors, and department cards
- \`public_resource_list\` — student perks with freshness labels
- \`public_projects\` — student showcase builds linked back to their events
- \`public_main_leaderboard\` — names, points, and ranks only (never emails or roll numbers)

\`\`\`sql
create or replace view public.public_blog_list with (security_invoker = true) as
  select
    id, title, author, description, image_url, category,
    external_url, series_id, featured, sort_order, created_at,
    slug, body_md, reading_time_min, published_at
  from public.blog_entries
  where status = 'published';
\`\`\`

## Concurrency-Safe Event Registrations

One subtle bug in naive RSVP forms is overbooking: two students hit Submit on the last seat at the same moment and both get a ticket. Our \`register_for_event\` Postgres RPC locks the event row inside the transaction using \`FOR UPDATE\`, verifies capacity, checks duplicate emails and roll numbers, and returns a generic \`ALREADY_REGISTERED\` failure without ever leaking another attendee's name, roll number, or ticket code.

When an event hits capacity, students can join the **waitlist** via \`join_event_waitlist\` instead of hitting a dead end.

## Mission Control: Auth0 + Per-User Checkboxes

Chapter leads shouldn't share one master password. Mission Control (\`/admin/\`) uses **Auth0** integrated with Supabase Third-Party Auth so each organizer signs in with their own verified email.

Authorization happens inside Postgres via \`public.has_perm(p_perm)\`—not by hiding buttons in the browser. A check-in volunteer can get **Registrations** and **Attendance** only, a content lead can get **Blog**, **Projects**, and **Resources**, and only Owners can manage **Access & Roles**.

## A Quick Note on How We Built It

This platform was built transparently with heavy AI collaboration (Antigravity, Gemini, Claude, and ChatGPT) across architecture, migrations, UI, and audits—with sole human direction, review, testing, and final decisions by **Narayan Bora**.

## What We'd Improve Next

Moving our blog natively onto \`/post.html\` was a big step away from bouncing readers off-site. Next up on the roadmap: tightening Content Security Policy headers further, automated smoke tests in CI, and richer post-event outcome pages for every completed workshop.

If you're a student at SR University and want to contribute—writing code, docs, or your first story—check out the [GitHub org](https://github.com/gdgsru) or tap **Write a Blog** on the Blog page.`
    },
    {
      id: '22222222-2222-2222-2222-222222222202',
      slug: 'dynamic-certificate-studio-engine',
      series_id: '11111111-1111-1111-1111-111111111101',
      title: 'Designing the Dynamic Certificate Studio Engine',
      description: 'Generating verified certificates on-the-fly with HTML5 Canvas and QR validation.',
      author: 'Tech Team',
      category: 'Design Systems',
      external_url: 'https://gdgsru.pages.dev/certificates/',
      reading_time_min: 5,
      published_at: '2026-12-08T10:00:00Z',
      body_md: `After a 120-student workshop, organizers used to spend an entire weekend generating PNG certificates in a design tool, uploading them one by one to Google Drive, and fixing misspelled names over DM for the next two weeks.

We replaced that entire manual pipeline with an **on-demand certificate engine** (\`assets/js/cert-engine.js\`) that runs right inside the attendee's browser. Nothing is pre-rendered, and no static certificate image files are stored on our servers.

## The Core Idea: Deterministic On-Demand Rendering

Every certificate is simply a pure function:

\`\`\`text
(template HTML + event details + verified attendee record) -> certificate
\`\`\`

When a student visits \`/certificates/\` and submits their name plus roll number or email:

1. The browser calls our \`claim-certificate\` Supabase Edge Function, which checks the confirmed attendance roster published by organizers.
2. If verified, it returns the attendee's exact name, event title, event date, and unique credential ID.
3. \`cert-engine.js\` loads the master template (\`certificate-default-template.html\`), substitutes placeholders, sanitizes the HTML, and mounts it inside a **sandboxed iframe**.
4. From that preview, the student can download a high-resolution **PNG**, print/save a **PDF**, copy the verification URL, or click **Add to LinkedIn Profile** with the credential pre-filled.

> Fix a typo in the attendance roster once, and the attendee gets a corrected certificate immediately on their next click—zero re-uploads required.

## Treating Templates as Untrusted Input

Because Mission Control lets authorized organizers preview and customize HTML certificate templates, our engine treats every template as untrusted text and runs a three-layer safety pipeline:

- **Escaped substitution**: Simple \`{{key}}\` placeholders HTML-escape every value. URL fields like \`logo_url\` run through an explicit allowlist allowing only \`https://\`, \`http://\`, \`blob:\`, or \`data:image/\`.
- **Allowlist sanitizer**: Before mounting, the output passes through a DOM sanitizer that strips scripts, inline event handlers, forms, and nested iframes.
- **Sandboxed preview**: The rendered document lives inside a sandboxed \`<iframe>\` with its own restrictive Content Security Policy.

\`\`\`js
const okUrl = (u) => {
  const t = String(u || '').trim();
  if (!t) return false;
  if (t.startsWith('#')) return true;
  if (t.startsWith('blob:') || t.startsWith('data:image/')) return true;
  return /^https?:\\/\\/[^\\s"'<>]+$/i.test(t);
};
\`\`\`

## Self-Hosted Fonts That Don't Flake Out

Nothing ruins a freshly downloaded certificate faster than a web font failing to load and silently falling back to Times New Roman inside canvas export.

We self-host the certificate font files via \`/assets/fonts/cert-fonts.css\` and embed them cleanly during rendering so downloads look identical on Chrome, Edge, mobile Safari, and slow campus networks.

## Public Verification & LinkedIn Integration

Every credential carries a unique ID pointing to \`/verify/?code=<CREDENTIAL_ID>\`. Anyone—recruiters, faculty, or peers—can confirm whether a certificate is **active & authentic** or **revoked**, and students get a one-click **Add to LinkedIn Profile** button that pre-populates the organization name, issue date, credential ID, and verification link.

## Lessons Learned

- **One shared renderer eliminates drift.** Both the public \`/certificates/\` page and the Mission Control live preview call \`window.GDGCert.buildDocument()\`, so what organizers preview is pixel-for-pixel what students download.
- **Clear status expectations reduce DMs.** Adding a 4-step status guide (*Check in → Roster published → Claim → Share & verify*) and a *Not finding my certificate?* checklist right under the claim form saves organizers dozens of repetitive messages after every session.`
    },
    {
      id: '22222222-2222-2222-2222-222222222203',
      slug: 'offline-first-pwa-campus-wifi',
      series_id: '11111111-1111-1111-1111-111111111101',
      title: 'Offline-First PWA on Campus Wi-Fi',
      description: 'Caching core shells and assets so attendees never lose access during workshops.',
      author: 'Shivank',
      category: 'Web Performance',
      external_url: 'https://gdgsru.pages.dev/',
      reading_time_min: 5,
      published_at: '2026-12-15T10:00:00Z',
      body_md: `Every campus developer club learns this lesson the hard way: the website feels blazing fast in your dorm room, and then **120 students walk into a seminar hall** and everyone opens their QR check-in pass at the exact same moment. The Wi-Fi stalls, requests hang, and a line forms out the door.

Here is how we tuned GDG SRU's service worker (\`sw.js\`), HTTP cache headers (\`_headers\`), and local boarding pass storage so attendees never get stranded offline.

## Three Caching Tiers Instead of One Blanket Rule

Not every file should be cached the same way. Treating an HTML page like a font file causes stale bugs; treating a font like an HTML page wastes megabytes on repeat visits. In \`sw.js\`, we split same-origin requests into three clear lanes:

1. **Network-First for HTML, \`config.js\`, JS & CSS**: Deployments and Mission Control edits appear right away without asking visitors to hard-refresh—while automatically falling back to the cached shell if the network drops.
2. **Cache-First for immutable fonts & vendor files**: WOFF2 font files under \`/assets/fonts/\` never change mid-flight, so we serve them straight from cache and avoid multi-megabyte refetches.
3. **Stale-While-Revalidate for images & icons**: Avatars, brand marks, and hero art paint instantaneously from cache while refreshing quietly in the background.

And for Mission Control (\`/admin/\` and \`/assets/admin/\`), requests always go **Network-First** with zero stale admin mutations served offline.

## The Subtle Trap: Immutable CSS + Service Worker Precaching

While optimizing our Lighthouse scores, we raised \`/assets/css/*\` in Cloudflare Pages \`_headers\` to:

\`\`\`text
/assets/css/*
  Cache-Control: public, max-age=31536000, immutable
\`\`\`

That made repeat page loads nearly instant—but it introduced a sneaky edge case during service worker upgrades: calling \`cache.add(url)\` on a cached immutable URL can read an older copy out of the browser's HTTP cache instead of fetching fresh bytes from the edge.

The fix in \`sw.js\` was a single line:

\`\`\`js
cache.add(new Request(url, { cache: 'reload' }))
\`\`\`

Now every time \`CACHE_NAME\` bumps (we verify consistency with a small CI audit script across all HTML files), the service worker bypasses the HTTP cache cleanly and guarantees every cached page shell matches the exact \`?v=...\` version deployed.

## Offline Boarding Passes (and Shared Lab PCs)

The single most important offline moment is the **check-in desk**. When a student registers for an event:

- Their ticket metadata and SVG QR code (\`qr-svg.js\`, zero external image dependency!) are saved inside \`localStorage\` under \`gdg_reg_pass_v1_<eventId>\`.
- Reopening \`/events/\` or \`/events/register/\` offline shows an **Offline ready — saved on this device** badge and lets them pull up their QR pass immediately—even in airplane mode.
- Because students also register from shared college lab computers, the pass toolbar includes a one-tap **Clear from this device** button so the next person at that desk never sees someone else's ticket.

## Measuring What Actually Matters

Fast on paper isn't fast for students. Alongside service worker tuning, we also measured and trimmed real bottlenecks:

- Reserving \`main#app { min-height: 100svh; }\` cut Cumulative Layout Shift (CLS) by **91–98%** across routes like \`/join/\` (\`1.05 → 0.09\`) and \`/\` (\`0.89 → 0.02\`).
- Batching DOM reads and writes in scroll listeners eliminated forced reflows on mobile.
- Deleting dead legacy CSS rules and respecting the persistent **Reduce motion** toggle keeps older budget Android phones snappy.

Next time you're standing in line before a workshop, try toggling airplane mode—your boarding pass, saved bookmarks, and core pages will still be right there.`
    }
  ];

  /* ---------- Strict XSS-Safe Markdown Renderer ---------- */
  function inlineMd(raw) {
    let s = esc(raw);
    // Inline code first using placeholders so formatting inside code stays literal
    const codes = [];
    s = s.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codes.push(`<code>${code}</code>`) - 1;
      return `\u0000C${idx}\u0000`;
    });
    // Images ![alt](url)
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, url) => {
      const u = safeUrl(url.replace(/&amp;/g, '&'));
      return u ? `<img src="${esc(u)}" alt="${alt}" loading="lazy">` : '';
    });
    // Links [label](url)
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const u = safeUrl(url.replace(/&amp;/g, '&'));
      if (!u) return label;
      const ext = /^https?:\/\//.test(u) && !u.startsWith(location.origin);
      return `<a href="${esc(u)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
    });
    // Bold & italic
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
    // Restore inline code
    s = s.replace(/\u0000C(\d+)\u0000/g, (_, i) => codes[Number(i)] || '');
    return s;
  }

  function renderMarkdown(md) {
    const src = String(md || '').replace(/\r\n/g, '\n');
    const lines = src.split('\n');
    const out = [];
    const toc = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];

      // Fenced code block
      const fence = line.match(/^```([\w+-]*)\s*$/);
      if (fence) {
        const lang = fence[1] || 'code';
        const buf = [];
        i++;
        while (i < lines.length && !/^```\s*$/.test(lines[i])) {
          buf.push(lines[i]);
          i++;
        }
        i++; // skip closing fence
        const codeText = buf.join('\n');
        out.push(`<div class="br-code-wrap"><div class="br-code-head"><span class="br-code-left"><span class="br-code-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="br-code-lang">${esc(lang)}</span></span><button type="button" class="br-copy-code">Copy</button></div><pre><code>${esc(codeText)}</code></pre></div>`);
        continue;
      }

      // Blank line
      if (!line.trim()) { i++; continue; }

      // Horizontal rule
      if (/^(\s*[-*_]\s*){3,}$/.test(line)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // Headings
      const hm = line.match(/^(#{1,4})\s+(.+)$/);
      if (hm) {
        const level = Math.min(4, Math.max(2, hm[1].length));
        const rawText = hm[2].trim();
        const hid = slugify(rawText) || `sec-${toc.length + 1}`;
        if (level === 2 || level === 3) toc.push({ level, id: hid, text: rawText });
        out.push(`<h${level} id="${esc(hid)}" class="br-h${level}">${inlineMd(rawText)}</h${level}>`);
        i++;
        continue;
      }

      // Blockquote
      if (/^>\s?/.test(line)) {
        const buf = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) {
          buf.push(lines[i].replace(/^>\s?/, ''));
          i++;
        }
        out.push(`<blockquote><p>${inlineMd(buf.join(' '))}</p></blockquote>`);
        continue;
      }

      // Pipe table
      if (line.includes('|') && i + 1 < lines.length && /^\|?[\s:-]+\|[\s|:-]+\|?$/.test(lines[i + 1])) {
        const parseRow = (r) => r.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        const head = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
          rows.push(parseRow(lines[i]));
          i++;
        }
        out.push(`<div class="br-table-wrap"><table><thead><tr>${head.map((c) => `<th>${inlineMd(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inlineMd(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^[-*+]\s+/, ''));
          i++;
        }
        out.push(`<ul>${items.map((it) => `<li>${inlineMd(it)}</li>`).join('')}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(line)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i])) {
          items.push(lines[i].replace(/^\d+\.\s+/, ''));
          i++;
        }
        out.push(`<ol>${items.map((it) => `<li>${inlineMd(it)}</li>`).join('')}</ol>`);
        continue;
      }

      // Paragraph
      const pBuf = [line];
      i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|>\s?|[-*+]\s+|\d+\.\s+|(\s*[-*_]\s*){3,}$)/.test(lines[i])) {
        pBuf.push(lines[i]);
        i++;
      }
      out.push(`<p>${inlineMd(pBuf.join(' '))}</p>`);
    }

    return { html: out.join('\n'), toc };
  }

  /* ---------- Supabase Data Fetch (graceful pre-migration fallback) ---------- */
  function getSb() {
    if (window.supabaseClient) return window.supabaseClient;
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY || !window.supabase?.createClient) return null;
    try {
      window.supabaseClient = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
      return window.supabaseClient;
    } catch {
      return null;
    }
  }

  async function fetchAllPosts(sb) {
    if (!sb) return { posts: SEED_POSTS, series: [] };
    const fullCols = 'id,title,author,description,image_url,category,external_url,series_id,featured,sort_order,created_at,slug,body_md,reading_time_min,published_at';
    const legacyCols = 'id,title,author,description,image_url,category,external_url,series_id,featured,sort_order,created_at';
    let posts = [];
    let series = [];

    try {
      const r = await sb.from('public_blog_list').select(fullCols).order('featured', { ascending: false }).order('sort_order').order('created_at', { ascending: false });
      if (!r.error && Array.isArray(r.data)) posts = r.data;
      else if (r.error && (r.error.code === '42703' || /column .* does not exist|schema cache/i.test(r.error.message || ''))) {
        const r2 = await sb.from('public_blog_list').select(legacyCols).order('featured', { ascending: false }).order('sort_order').order('created_at', { ascending: false });
        if (!r2.error && Array.isArray(r2.data)) posts = r2.data;
      }
    } catch (_) {}

    if (!posts.length) posts = SEED_POSTS;

    try {
      const sr = await sb.from('public_blog_series').select('id,title,slug,color').order('sort_order');
      if (!sr.error && Array.isArray(sr.data)) series = sr.data;
    } catch (_) {}

    return { posts, series };
  }

  const postSlug = (p) => p.slug || p.id || slugify(p.title);
  const postHref = (p) => `/post.html?slug=${encodeURIComponent(postSlug(p))}`;

  function renderEmpty(main, title, desc) {
    main.innerHTML = `<div class="br-shell"><div class="br-empty">
      <h1>${esc(title)}</h1>
      <p>${esc(desc)}</p>
      <a class="br-back" href="/blog/">← Back to all blog stories</a>
    </div></div>`;
  }

  function setupProgressBar() {
    let bar = document.getElementById('br-progress');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'br-progress';
      bar.className = 'br-progress';
      bar.setAttribute('aria-hidden', 'true');
      document.body.appendChild(bar);
    }
    const update = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      const pct = h > 0 ? Math.min(100, Math.max(0, (window.scrollY / h) * 100)) : 0;
      bar.style.width = pct.toFixed(1) + '%';
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  async function init() {
    const main = document.querySelector('main#app');
    if (!main) return;

    const params = new URLSearchParams(location.search);
    const pathMatch = location.pathname.match(/\/blog\/read\/([^/]+)\/?$/);
    const target = (params.get('slug') || params.get('id') || (pathMatch ? decodeURIComponent(pathMatch[1]) : '')).trim().toLowerCase();

    if (!target) {
      renderEmpty(main, 'Pick a story to read', 'Browse our series and community stories on the main blog page.');
      return;
    }

    const sb = getSb();
    const { posts, series } = await fetchAllPosts(sb);
    const post = posts.find((p) =>
      String(p.slug || '').toLowerCase() === target ||
      String(p.id || '').toLowerCase() === target ||
      slugify(p.title) === target
    );

    if (!post) {
      renderEmpty(main, 'Story not found', 'This article may have been moved or is still a draft.');
      return;
    }

    // Update page title & meta
    document.title = `${post.title} · GDG SRU Blog`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && post.description) metaDesc.setAttribute('content', post.description);

    const matchedSeries = series.find((s) => s.id === post.series_id || s.slug === post.series_id);
    const colorKey = ['b', 'g', 'y', 'r'].includes(matchedSeries?.color) ? matchedSeries.color : 'b';
    const palette = {
      b: { a: '#4285f4', a2: '#669df6' },
      g: { a: '#34a853', a2: '#5bb974' },
      y: { a: '#fbbc04', a2: '#fdd663' },
      r: { a: '#ea4335', a2: '#ee675c' }
    }[colorKey];
    const heroShapes = {
      b: `<circle cx="290" cy="175" r="68" fill="#fbbc04" opacity=".88"/><path d="M120 340a96 96 0 0 1 96-96v96z" fill="#ea4335" opacity=".86"/><rect x="148" y="88" width="46" height="46" rx="14" fill="#34a853" opacity=".88" transform="rotate(-14 171 111)"/>`,
      g: `<rect x="255" y="120" width="84" height="84" rx="26" fill="#fbbc04" opacity=".88" transform="rotate(14 297 162)"/><path d="M135 330a78 78 0 0 1 78-78v78z" fill="#4285f4" opacity=".9"/><circle cx="178" cy="112" r="28" fill="#ea4335" opacity=".85"/>`,
      y: `<circle cx="185" cy="195" r="66" fill="#34a853" opacity=".88"/><rect x="235" y="102" width="110" height="42" rx="21" fill="#ea4335" opacity=".88"/><path d="M225 335a72 72 0 0 1 144 0z" fill="#4285f4" opacity=".86"/>`,
      r: `<circle cx="290" cy="170" r="66" fill="#4285f4" opacity=".88"/><rect x="135" y="110" width="86" height="86" rx="24" fill="#fbbc04" opacity=".88" transform="rotate(-11 178 153)"/><circle cx="220" cy="272" r="36" fill="#34a853" opacity=".88"/>`
    }[colorKey];
    const hasNativeBody = !!String(post.body_md || '').trim();
    const { html: bodyHtml, toc } = hasNativeBody ? renderMarkdown(post.body_md) : { html: '', toc: [] };
    const readMins = Number(post.reading_time_min) || (hasNativeBody ? estimateMinutes(post.body_md) : 0);
    const dateText = fmtDate(post.published_at || post.created_at);
    const cover = safeUrl(post.image_url);
    const extUrl = safeUrl(post.external_url);

    // Same-series prev/next + related
    const siblings = posts.filter((p) => post.series_id && p.series_id === post.series_id);
    const idx = siblings.findIndex((p) => p.id === post.id);
    const prev = idx > 0 ? siblings[idx - 1] : null;
    const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;
    const related = posts.filter((p) => p.id !== post.id).slice(0, 3);

    const tocDesktopHtml = toc.length >= 2
      ? `<aside class="br-toc-desktop" aria-label="In this article">
          <div class="br-toc-title">In this article</div>
          <nav class="br-toc-rail">
            ${toc.map((t, ti) => `<a href="#${esc(t.id)}" class="${t.level === 3 ? 'is-sub' : ''}${ti === 0 ? ' is-active' : ''}">${esc(t.text)}</a>`).join('')}
          </nav>
        </aside>`
      : '';
    const tocMobileHtml = toc.length >= 2
      ? `<details class="br-toc-mobile">
          <summary>Jump to section (${toc.length})</summary>
          <nav>${toc.map((t) => `<a href="#${esc(t.id)}" class="${t.level === 3 ? 'is-sub' : ''}">${esc(t.text)}</a>`).join('')}</nav>
        </details>`
      : '';

    const bmId = `blog:${postSlug(post)}`;
    const readBm = () => {
      try { return (JSON.parse(localStorage.getItem('gdg_bookmarks_v1') || '[]') || []).some((x) => x.id === bmId); }
      catch { return false; }
    };
    const relPalette = ['#4285f4', '#34a853', '#fbbc04', '#ea4335'];

    main.innerHTML = `
      <article class="br-shell" data-c="${colorKey}">
        <div class="br-back-row">
          <div class="br-crumbs">
            <a class="br-back" href="/blog/">← All stories</a>
            ${matchedSeries ? `<span class="br-crumb-sep" aria-hidden="true">/</span><a class="br-back" href="/blog/?series=${encodeURIComponent(matchedSeries.slug || matchedSeries.id)}">${esc(matchedSeries.title)}</a>` : ''}
          </div>
        </div>

        <header class="br-hero">
          ${cover ? `<div class="br-hero-cover"><img src="${esc(cover)}" alt="${esc(post.title)}" loading="eager" decoding="async"></div>` : `
            <div class="br-hero-grid-bg" aria-hidden="true"></div>
            <div class="br-hero-art" aria-hidden="true">
              <svg viewBox="0 0 420 380" preserveAspectRatio="xMaxYMid slice">
                <defs>
                  <linearGradient id="brBeam" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="${palette.a}" stop-opacity=".55"/>
                    <stop offset="100%" stop-color="${palette.a}" stop-opacity=".04"/>
                  </linearGradient>
                </defs>
                <path d="M235 0v18" stroke="#64748b" stroke-width="3"/>
                <rect x="200" y="18" width="70" height="20" rx="10" fill="#475569"/>
                <rect x="218" y="36" width="34" height="8" rx="4" fill="${palette.a2}"/>
                <path d="M220 44h30l170 336H50z" fill="url(#brBeam)"/>
                ${heroShapes}
                <ellipse cx="235" cy="348" rx="135" ry="12" fill="${palette.a}" opacity=".28"/>
              </svg>
            </div>`}
          <div class="br-hero-inner">
            <div class="br-badges">
              ${matchedSeries ? `<a class="br-pill br-pill-accent" href="/blog/?series=${encodeURIComponent(matchedSeries.slug || matchedSeries.id)}">${esc(matchedSeries.title)}</a>` : ''}
              ${post.category ? `<span class="br-pill br-pill-glass"><i class="br-pill-dot" aria-hidden="true"></i>${esc(post.category)}</span>` : ''}
              ${readMins ? `<span class="br-pill br-pill-glass">${readMins} min read</span>` : ''}
              ${dateText ? `<span class="br-pill br-pill-glass">${esc(dateText)}</span>` : ''}
            </div>
            <h1 class="br-title">${esc(post.title)}</h1>
            ${post.description ? `<p class="br-lead">${esc(post.description)}</p>` : ''}
          </div>
          <div class="br-hero-foot">
            <div class="br-author">
              <div class="br-avatar" aria-hidden="true">${esc(initials(post.author))}</div>
              <div>
                <b>${esc(post.author || 'GDG SRU')}</b>
                <span>GDG on Campus · SR University</span>
              </div>
            </div>
            <div class="br-actions">
              <button type="button" class="br-action-btn${readBm() ? ' is-saved' : ''}" id="br-save-btn">${readBm() ? '✓ Saved' : '🔖 Save'}</button>
              <button type="button" class="br-action-btn" id="br-copy-link">Copy link</button>
            </div>
          </div>
        </header>

        <div class="br-layout${tocDesktopHtml ? ' has-toc' : ''}">
          ${tocDesktopHtml}
          <div>
            ${tocMobileHtml}
            ${hasNativeBody ? `<div class="br-prose">${bodyHtml}</div>` : `
              <div class="br-prose">
                <p>${esc(post.description || 'This story is hosted on its original publication platform.')}</p>
              </div>
              ${extUrl ? `<div class="br-source-box">
                <p>This older article was originally published externally. New stories are published natively on GDG SRU.</p>
                <a class="br-source-cta" href="${esc(extUrl)}" target="_blank" rel="noopener noreferrer">Read original article ↗</a>
              </div>` : ''}`}
            ${hasNativeBody && extUrl ? `
              <div class="br-source-box">
                <p>Also published or referenced externally.</p>
                <a class="br-back" href="${esc(extUrl)}" target="_blank" rel="noopener noreferrer">View original source ↗</a>
              </div>` : ''}
          </div>
        </div>

        <section class="br-author-card" aria-label="About the author">
          <div class="br-author-card-main">
            <div class="br-avatar" aria-hidden="true">${esc(initials(post.author))}</div>
            <div>
              <h3>Written by ${esc(post.author || 'GDG SRU')}</h3>
              <p>Published natively on GDG on Campus · SR University. Have a build log, workshop recap, or tutorial worth sharing with campus developers?</p>
            </div>
          </div>
          <button type="button" class="br-write-btn" id="br-write-story">Write a story →</button>
        </section>

        ${(prev || next) ? `
          <nav class="br-nav-grid" aria-label="Series navigation">
            ${prev ? `<a class="br-nav-card" href="${postHref(prev)}"><small>← Previous in series</small><b>${esc(prev.title)}</b></a>` : '<div></div>'}
            ${next ? `<a class="br-nav-card" href="${postHref(next)}" style="text-align:right"><small>Next in series →</small><b>${esc(next.title)}</b></a>` : ''}
          </nav>` : ''}

        ${related.length ? `
          <section class="br-related">
            <h3>More from GDG SRU</h3>
            <div class="br-related-grid">
              ${related.map((r, ri) => `
                <a class="br-rel-card" href="${postHref(r)}" style="--rel-c:${relPalette[ri % 4]}">
                  <small>${esc(r.category || 'Story')}</small>
                  <b>${esc(r.title)}</b>
                  <span>${esc(r.description || 'Read this story on GDG SRU.')}</span>
                  <div class="br-rel-foot">Read article →</div>
                </a>`).join('')}
            </div>
          </section>` : ''}
      </article>`;

    // Live scroll-spy for TOC active section highlighting
    const tocLinks = [...main.querySelectorAll('.br-toc-rail a')];
    if (tocLinks.length && 'IntersectionObserver' in window) {
      const headings = tocLinks.map((a) => document.getElementById(a.getAttribute('href').slice(1))).filter(Boolean);
      const io = new IntersectionObserver((entries) => {
        const vis = entries.filter((en) => en.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!vis) return;
        const id = '#' + vis.target.id;
        tocLinks.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === id));
      }, { rootMargin: '-96px 0px -65% 0px', threshold: [0, 1] });
      headings.forEach((h) => io.observe(h));
    }

    // Wire Write a story CTA
    main.querySelector('#br-write-story')?.addEventListener('click', () => {
      if (window.GDGStudentUX?.openSubmissionModal) window.GDGStudentUX.openSubmissionModal('blog');
      else location.href = '/blog/';
    });

    // Wire Copy Code buttons
    main.querySelectorAll('.br-copy-code').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.closest('.br-code-wrap')?.querySelector('code')?.textContent || '';
        try {
          await navigator.clipboard.writeText(code);
          btn.textContent = 'Copied!';
          setTimeout(() => { btn.textContent = 'Copy'; }, 1800);
        } catch (_) {}
      });
    });

    // Wire Copy Link button
    main.querySelector('#br-copy-link')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      try {
        await navigator.clipboard.writeText(location.href);
        btn.textContent = '✓ Copied!';
        setTimeout(() => { btn.textContent = 'Copy link'; }, 1800);
      } catch (_) {}
    });

    // Wire Bookmark button (reuses StudentUX helper if loaded)
    main.querySelector('#br-save-btn')?.addEventListener('click', (e) => {
      const btn = e.currentTarget;
      if (window.GDGStudentUX?.toggleBookmark) {
        const saved = window.GDGStudentUX.toggleBookmark({
          id: bmId,
          title: post.title,
          type: 'blog',
          url: postHref(post)
        });
        btn.classList.toggle('is-saved', saved);
        btn.textContent = saved ? '✓ Saved' : '🔖 Save';
      }
    });

    setupProgressBar();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
