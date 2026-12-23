/* GDG SRU · Native Editorial Blog Reader (/blog/post.html?slug=...)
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
      reading_time_min: 4,
      published_at: '2026-12-01T10:00:00Z',
      body_md: `When we started building the GDG on Campus SR University website, we wanted one thing above all: **fast load times on campus Wi-Fi and zero maintenance headaches**.

## Why Static + Supabase?

Instead of running a heavy backend server 24/7, the public site deploys as pure static HTML, CSS, and JavaScript on **Cloudflare Pages**. Dynamic data—events, registrations, blog posts, resources, and certificates—lives in **Supabase Postgres** protected by Row-Level Security (RLS).

> Every public page remains readable even during traffic spikes, while organizers update everything live from Mission Control.

## Key Engineering Decisions

- **Progressive enhancement**: Core content loads fast, and interactive features layer cleanly on top.
- **Offline resilience**: A service worker caches page shells and boarding passes so attendees never get stuck at the check-in desk.
- **Auth0 + RBAC**: Organizers sign in with Auth0 and only see the Mission Control tabs granted by their role checkboxes.

\`\`\`sql
-- Example: safe public view exposing only published stories
create or replace view public.public_blog_list with (security_invoker = true) as
  select id, title, author, description, category, slug, body_md
  from public.blog_entries
  where status = 'published';
\`\`\`

## What Comes Next

With native blog publishing live, any student can pitch a build log or tutorial straight into the Mission Control review queue and ship their article right here on \`gdgsru.pages.dev\`.`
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
      reading_time_min: 3,
      published_at: '2026-12-08T10:00:00Z',
      body_md: `Storing hundreds of pre-rendered PNG certificates per workshop eats storage quickly and breaks whenever a student spots a typo in their name.

## Render On Demand

Our certificate engine generates PDFs and PNG banners **directly inside the attendee's browser**. When you claim a certificate:

1. We check the confirmed attendance roster via an Edge Function.
2. We inject your name, event title, date, and credential ID into the master vector template.
3. Self-hosted fonts render crisply onto canvas for instant download.

## Public Verification

Every certificate carries a unique ID linked to \`/verify/?code=...\`. Recruiters and peers can confirm authenticity in one click, and students can add credentials straight to LinkedIn.`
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
      reading_time_min: 3,
      published_at: '2026-12-15T10:00:00Z',
      body_md: `Lecture hall Wi-Fi drops right when 120 students try to pull up their QR check-in pass at the same time.

## How We Solved It

- **Immutable versioned assets**: CSS and JS use \`?v=...\` cache-busting strings with long-lived HTTP caching.
- **Service Worker shell precaching**: Core routes refresh cleanly on every service worker bump.
- **Local boarding passes**: Once you RSVP, your ticket and SVG QR code stay cached on your device—with a one-tap **Clear from this device** button for shared lab PCs.`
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
        out.push(`<div class="br-code-wrap"><div class="br-code-head"><span>${esc(lang)}</span><button type="button" class="br-copy-code">Copy</button></div><pre><code>${esc(codeText)}</code></pre></div>`);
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
        out.push(`<h${level} id="${esc(hid)}">${inlineMd(rawText)}</h${level}>`);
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
  const postHref = (p) => `/blog/post.html?slug=${encodeURIComponent(postSlug(p))}`;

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

    const tocHtml = toc.length >= 2
      ? `<nav class="br-toc" aria-label="On this page">
          <div class="br-toc-title">On this page</div>
          ${toc.map((t) => `<a href="#${esc(t.id)}" class="${t.level === 3 ? 'is-sub' : ''}">${esc(t.text)}</a>`).join('')}
        </nav>`
      : '';

    const bmId = `blog:${postSlug(post)}`;
    const readBm = () => {
      try { return (JSON.parse(localStorage.getItem('gdg_bookmarks_v1') || '[]') || []).some((x) => x.id === bmId); }
      catch { return false; }
    };

    main.innerHTML = `
      <article class="br-shell">
        <div class="br-back-row">
          <a class="br-back" href="/blog/">← All stories</a>
          ${matchedSeries ? `<a class="br-back" href="/blog/?series=${encodeURIComponent(matchedSeries.slug || matchedSeries.id)}">${esc(matchedSeries.title)}</a>` : ''}
        </div>

        <header class="br-header">
          <div class="br-badges">
            ${post.category ? `<span class="br-pill">${esc(post.category)}</span>` : ''}
            ${readMins ? `<span class="br-pill br-pill-soft">${readMins} min read</span>` : ''}
            ${dateText ? `<span class="br-pill br-pill-soft">${esc(dateText)}</span>` : ''}
          </div>
          <h1 class="br-title">${esc(post.title)}</h1>
          ${post.description ? `<p class="br-lead">${esc(post.description)}</p>` : ''}
          <div class="br-meta-bar">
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

        ${cover ? `<figure class="br-cover"><img src="${esc(cover)}" alt="${esc(post.title)}" loading="eager" decoding="async"></figure>` : ''}

        <div class="br-layout${tocHtml ? ' has-toc' : ''}">
          ${tocHtml}
          <div>
            ${hasNativeBody ? `<div class="br-prose">${bodyHtml}</div>` : `
              <div class="br-prose">
                <p>${esc(post.description || 'This story is hosted on its original publication platform.')}</p>
              </div>
              ${extUrl ? `<div class="br-source-box">
                <p>This older article was originally published externally. We're moving new stories natively onto GDG SRU.</p>
                <a class="br-source-cta" href="${esc(extUrl)}" target="_blank" rel="noopener noreferrer">Read original article ↗</a>
              </div>` : ''}`}
            ${hasNativeBody && extUrl ? `
              <div class="br-source-box">
                <p>Also published or referenced externally.</p>
                <a class="br-back" href="${esc(extUrl)}" target="_blank" rel="noopener noreferrer">View original source ↗</a>
              </div>` : ''}
          </div>
        </div>

        ${(prev || next) ? `
          <nav class="br-nav-grid" aria-label="Series navigation">
            ${prev ? `<a class="br-nav-card" href="${postHref(prev)}"><small>← Previous in series</small><b>${esc(prev.title)}</b></a>` : '<div></div>'}
            ${next ? `<a class="br-nav-card" href="${postHref(next)}" style="text-align:right"><small>Next in series →</small><b>${esc(next.title)}</b></a>` : ''}
          </nav>` : ''}

        ${related.length ? `
          <section class="br-related">
            <h3>More from GDG SRU</h3>
            <div class="br-related-grid">
              ${related.map((r) => `
                <a class="br-rel-card" href="${postHref(r)}">
                  <small>${esc(r.category || 'Story')}</small>
                  <b>${esc(r.title)}</b>
                  <span>${esc(r.description || 'Read this story on GDG SRU.')}</span>
                </a>`).join('')}
            </div>
          </section>` : ''}
      </article>`;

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
