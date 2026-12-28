/* GDG SRU · Project Showcase (/projects/)
   Reads published projects via Supabase public_projects (graceful empty state before migration).
*/
(() => {
  'use strict';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeUrl = (v) => {
    const s = String(v || '').trim();
    if (!s) return '';
    if (s.startsWith('/') && !s.startsWith('//')) return s;
    try { const u = new URL(s); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; }
    catch { return ''; }
  };

  async function init() {
    const root = document.getElementById('projects-root');
    if (!root) return;

    const grid = root.querySelector('#pj-grid');
    const countEl = root.querySelector('#pj-count');
    const searchEl = root.querySelector('#pj-search');
    const techEl = root.querySelector('#pj-tech');
    const eventEl = root.querySelector('#pj-event');
    const featBtn = root.querySelector('#pj-featured');

    let projects = [];
    let onlyFeatured = false;

    const loadProjects = async () => {
      if (typeof window.GDGFetchProjects === 'function') {
        const res = await window.GDGFetchProjects();
        return Array.isArray(res?.data) ? res.data : [];
      }
      const url = window.SUPABASE_URL, key = window.SUPABASE_ANON_KEY;
      if (!url || !key || !window.supabase?.createClient) return [];
      const sb = window.supabaseClient || window.supabase.createClient(url, key);
      try {
        const r = await sb.from('public_projects')
          .select('id,title,slug,summary,description,tech_stack,team_names,event_id,event_title,event_slug,repo_url,demo_url,cover_url,accent_color,featured,sort_order')
          .order('featured', { ascending: false })
          .order('sort_order')
          .order('created_at', { ascending: false });
        if (!r.error && Array.isArray(r.data)) return r.data;
      } catch (_) {}
      return [];
    };

    const normalizeStack = (raw) => {
      if (Array.isArray(raw)) return raw.map((x) => String(x || '').trim()).filter(Boolean);
      if (typeof raw === 'string') return raw.split(',').map((x) => x.trim()).filter(Boolean);
      return [];
    };

    const populateFilters = () => {
      const techs = [...new Set(projects.flatMap((p) => normalizeStack(p.tech_stack)))].sort((a, b) => a.localeCompare(b));
      techs.forEach((t) => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t;
        techEl.appendChild(opt);
      });
      const eventsMap = new Map();
      projects.forEach((p) => {
        if (p.event_slug && p.event_title) eventsMap.set(p.event_slug, p.event_title);
      });
      eventsMap.forEach((title, slug) => {
        const opt = document.createElement('option');
        opt.value = slug;
        opt.textContent = title;
        eventEl.appendChild(opt);
      });
      const urlEvent = new URLSearchParams(location.search).get('event');
      if (urlEvent && eventsMap.has(urlEvent)) eventEl.value = urlEvent;
    };

    const render = () => {
      const q = (searchEl.value || '').trim().toLowerCase();
      const tech = techEl.value;
      const evSlug = eventEl.value;

      const list = projects.filter((p) => {
        if (onlyFeatured && !p.featured) return false;
        const stack = normalizeStack(p.tech_stack);
        if (tech !== 'all' && !stack.includes(tech)) return false;
        if (evSlug !== 'all' && p.event_slug !== evSlug) return false;
        if (q) {
          const hay = `${p.title} ${p.summary || ''} ${p.description || ''} ${p.team_names || ''} ${p.event_title || ''} ${stack.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      if (countEl) {
        countEl.textContent = projects.length
          ? `Showing ${list.length} of ${projects.length} project${projects.length === 1 ? '' : 's'}`
          : '';
      }

      if (!projects.length) {
        grid.innerHTML = `<div class="pj-empty">
          <h2>Student projects are coming soon</h2>
          <p>Hackathon builds, workshop demos, and open-source campus tools shipped by GDG on Campus SR University members will be showcased here.</p>
          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <a class="pj-btn primary" href="/events/">Browse Upcoming Events →</a>
            <a class="pj-btn" href="https://github.com/gdgsru" target="_blank" rel="noopener noreferrer">Visit GitHub Org ↗</a>
          </div>
        </div>`;
        return;
      }

      if (!list.length) {
        grid.innerHTML = `<div class="pj-empty">
          <h2>No projects match those filters</h2>
          <p>Try clearing your search or switching the technology/event filter.</p>
          <button type="button" class="pj-btn" id="pj-reset">Clear filters</button>
        </div>`;
        grid.querySelector('#pj-reset')?.addEventListener('click', () => {
          searchEl.value = '';
          techEl.value = 'all';
          eventEl.value = 'all';
          onlyFeatured = false;
          featBtn.setAttribute('aria-pressed', 'false');
          render();
        });
        return;
      }

      const accentIdx = { blue: 0, yellow: 1, red: 2, green: 3 };
      const useSpotlight = !!(window.GDG16 && typeof window.GDG16.perk === 'function');
      grid.classList.toggle('g16-row', useSpotlight);
      grid.classList.toggle('g16-perks', useSpotlight);

      grid.innerHTML = list.map((p, idx) => {
        const stack = normalizeStack(p.tech_stack);
        const cover = safeUrl(p.cover_url);
        const demo = safeUrl(p.demo_url);
        const repo = safeUrl(p.repo_url);
        const accent = ['blue', 'green', 'yellow', 'red'].includes(p.accent_color) ? p.accent_color : 'blue';
        const evLink = p.event_slug ? `/event.html?slug=${encodeURIComponent(p.event_slug)}` : '';

        if (useSpotlight) {
          const steps = [];
          if (p.description && p.description !== p.summary) steps.push(String(p.description).slice(0, 180));
          if (p.team_names) steps.push(`Built by: ${p.team_names}`);
          if (stack.length) steps.push(`Stack: ${stack.slice(0, 6).join(', ')}`);
          if (p.event_title) steps.push(`Event: ${p.event_title}`);
          if (repo && demo) steps.push(`Source code: ${repo}`);
          if (!steps.length) steps.push('Explore the live build or source repository with the button above.');

          const primaryUrl = demo || repo || evLink;
          const primaryCta = demo ? 'Live demo' : (repo ? 'GitHub code' : 'View event');
          const liveBadge = p.featured ? 'Featured' : (repo ? 'Open source' : 'Student build');
          const cardIdx = p.accent_color in accentIdx ? accentIdx[p.accent_color] : idx;

          const cardHtml = window.GDG16.perk({
            kind: p.team_names ? `By ${p.team_names}` : 'Student project',
            title: p.title,
            text: p.summary || 'Student-built project from GDG on Campus SR University.',
            tags: stack.slice(0, 3),
            chip: p.event_title || 'Community build',
            live: liveBadge,
            url: primaryUrl,
            cta: primaryCta,
            steps,
            image: cover || '',
            note: ''
          }, cardIdx);

          return `<div class="res-card-wrap pj-spot-wrap">${cardHtml}${repo && demo ? `<a class="res-fresh-pill is-verified pj-repo-link" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub repo ↗</a>` : ''}</div>`;
        }

        return `<article class="pj-card">
          <div class="pj-cover" data-accent="${accent}">
            ${cover ? `<img src="${esc(cover)}" alt="${esc(p.title)}" loading="lazy"><div class="pj-cover-scrim"></div>` : '<div class="pj-cover-grid" aria-hidden="true"></div>'}
            <div class="pj-cover-top">
              ${p.event_title && evLink ? `<a class="pj-pill-glass" href="${esc(evLink)}">${esc(p.event_title)}</a>` : '<span class="pj-pill-glass">Community Build</span>'}
              ${p.featured ? '<span class="pj-pill-glass pj-pill-featured">Featured</span>' : ''}
            </div>
          </div>
          <div class="pj-body">
            <h2 class="pj-title">${esc(p.title)}</h2>
            ${p.team_names ? `<div class="pj-team">Built by ${esc(p.team_names)}</div>` : ''}
            ${p.summary ? `<p class="pj-summary">${esc(p.summary)}</p>` : ''}
            ${stack.length ? `<div class="pj-stack">${stack.slice(0, 6).map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
            <div class="pj-acts">
              ${demo ? `<a class="pj-btn primary sm" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Live Demo ↗</a>` : ''}
              ${repo ? `<a class="pj-btn sm" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub Code ↗</a>` : ''}
            </div>
          </div>
        </article>`;
      }).join('');
    };

    try {
      projects = await loadProjects();
    } catch (_) {
      projects = [];
    }

    populateFilters();
    render();

    searchEl.addEventListener('input', render);
    techEl.addEventListener('change', render);
    eventEl.addEventListener('change', render);
    featBtn.addEventListener('click', () => {
      onlyFeatured = !onlyFeatured;
      featBtn.setAttribute('aria-pressed', String(onlyFeatured));
      render();
    });
  }

  // Wait briefly for config-loader/supabase to finish attaching
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(init, 120));
  } else {
    setTimeout(init, 120);
  }
})();
