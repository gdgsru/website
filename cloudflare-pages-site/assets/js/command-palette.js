/* GDG SRU · Unified Search & Developer Command Palette (Ctrl + K / Cmd + K / /)
   Searches live cached Events, Blog Series & Posts, Resources, plus Navigation & Actions.
*/
(() => {
  'use strict';

  const ICONS = {
    event: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    blog: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    resource: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    series: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
    project: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>'
  };

  const COMMANDS = [
    // Navigation
    { id: 'nav-home', scope: 'pages', category: 'Navigation', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>', title: 'Home', desc: 'Welcome to GDG on Campus SR University', url: '/', keywords: 'home main campus warangal sru' },
    { id: 'nav-events', scope: 'pages', category: 'Navigation', icon: ICONS.event, title: 'Events & Workshops', desc: 'List and month calendar view of sessions & hackathons', url: '/events/', keywords: 'events sessions workshops hackathons calendar meetups schedule' },
    { id: 'nav-reg', scope: 'pages', category: 'Navigation', icon: ICONS.event, title: 'Event Registration', desc: 'Register for open sessions and get your digital QR pass', url: '/events/register/', keywords: 'register rsvp ticket pass qr join event' },
    { id: 'nav-team', scope: 'pages', category: 'Navigation', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>', title: 'Core Team', desc: 'Meet the organizers, domain leads, and mentors', url: '/team/', keywords: 'team members organizers leads advisors people who' },
    { id: 'nav-blog', scope: 'pages', category: 'Navigation', icon: ICONS.blog, title: 'Tech Blogs', desc: 'Engineering articles, architectures, and student tutorials', url: '/blog/', keywords: 'blogs posts articles engineering writeups code tutorials' },
    { id: 'nav-projects', scope: 'pages', category: 'Navigation', icon: ICONS.project, title: 'Project Showcase', desc: 'Student-built apps, hackathon demos, and open-source tools', url: '/projects/', keywords: 'projects showcase builds hackathon demos apps open source github' },
    { id: 'nav-join', scope: 'pages', category: 'Navigation', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>', title: 'Join Community', desc: 'Become an official member of the GDG SRU chapter', url: '/join/', keywords: 'join register signup member apply onboarding discord' },
    { id: 'nav-certs', scope: 'pages', category: 'Navigation', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/></svg>', title: 'Claim Certificate', desc: 'Download event credentials with verification hash', url: '/certificates/', keywords: 'certificates claim attend credentials badge award' },
    { id: 'nav-verify', scope: 'pages', category: 'Navigation', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>', title: 'Verify Certificate', desc: 'Validate certificate cryptographic authenticity', url: '/verify/', keywords: 'verify validate check credential qr hash authenticity' },
    { id: 'nav-leaderboard', scope: 'pages', category: 'Navigation', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2z"/></svg>', title: 'Leaderboard', desc: 'Student contributor rankings and community points', url: '/leaderboard/', keywords: 'leaderboard points rank score contributors badges' },
    { id: 'nav-resources', scope: 'pages', category: 'Navigation', icon: ICONS.resource, title: 'Resource Hub', desc: 'Roadmaps, developer kits, and learning materials', url: '/resources/', keywords: 'resources roadmaps perks guides cheat sheets github' },
    { id: 'nav-privacy', scope: 'pages', category: 'Navigation', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>', title: 'Privacy Policy', desc: 'Data retention, analytics, and community terms', url: '/privacy/', keywords: 'privacy policy terms legal data gdpr' },

    // Developer Actions & Accessibility
    { id: 'act-motion', scope: 'pages', category: 'Accessibility & Tools', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>', title: 'Toggle Reduced Motion', desc: 'Reduce or restore site animations and transitions', action: () => { if (window.GDGMotion?.toggle) window.GDGMotion.toggle(); }, keywords: 'motion reduced accessibility a11y calm still animations' },
    { id: 'act-pass', scope: 'pages', category: 'Community', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>', title: 'Claim GDG Member Pass', desc: 'Create your official digital member pass (Season 2026)', action: () => { if (window.openMemberPassStudio) window.openMemberPassStudio(); }, keywords: 'member pass card badge id digital pass avatar photo sru 2026' },
    { id: 'act-confetti', scope: 'pages', category: 'Developer Tools', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>', title: 'Fire Confetti Cannon', desc: 'Explode Google-colored geometric confetti across the screen', action: () => { if (window.gdg && window.gdg.confetti) window.gdg.confetti(); }, keywords: 'confetti party celebrate animation colors' },
    { id: 'act-matrix', scope: 'pages', category: 'Developer Tools', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>', title: 'Toggle Matrix Theme', desc: 'Turn the website into phosphorescent green cyberpunk mode', action: () => { if (window.gdg && window.gdg.matrix) window.gdg.matrix(); }, keywords: 'matrix hacker green terminal cyberpunk theme dark' },
    { id: 'act-discord', scope: 'pages', category: 'Community', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>', title: 'Open Discord Server', desc: 'Connect with 1,000+ SR University student developers', url: 'https://discord.gg/htSJMNcdZs', external: true, keywords: 'discord chat community channels server voice' },
    { id: 'act-github', scope: 'pages', category: 'Community', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>', title: 'GitHub Organization', desc: 'Explore open-source projects and campus repositories', url: 'https://github.com/gdgsru', external: true, keywords: 'github code repos repositories git open source' },
    { id: 'act-official', scope: 'pages', category: 'Community', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>', title: 'Official GDG Chapter Page', desc: 'Google Developer Groups official community platform', url: 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/', external: true, keywords: 'google developer official chapter rsvp bevvy platform' },
    { id: 'act-mc', scope: 'pages', category: 'Administration', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>', title: 'Mission Control Portal', desc: 'Admin console for core leads (Protected)', url: '/admin/', keywords: 'mission control admin portal login auth backend manage' }
  ];

  const SCOPES = [
    ['all', 'All'],
    ['events', 'Events'],
    ['projects', 'Projects'],
    ['blogs', 'Blogs'],
    ['resources', 'Resources'],
    ['pages', 'Pages']
  ];

  let modalEl = null;
  let inputEl = null;
  let listEl = null;
  let tabsEl = null;
  let filtered = [...COMMANDS];
  let dynamicItems = [];
  let dynamicLoaded = false;
  let dynamicLoading = false;
  let dynamicPromise = null;
  let activeScope = 'all';
  let selectedIndex = 0;
  let isOpen = false;
  let lastActiveElement = null;

  const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const safeHref = (v) => {
    const s = String(v || '').trim();
    if (!s) return '';
    if (s.startsWith('/') && !s.startsWith('//')) return s;
    try { const u = new URL(s); return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : ''; }
    catch { return ''; }
  };

  function formatEventDate(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(iso));
    } catch { return ''; }
  }

  function buildDynamicItems(data) {
    const out = [];
    const now = Date.now();

    (data.events || []).forEach((e) => {
      if (!e || !e.title) return;
      const endTs = e.end_at ? new Date(e.end_at).getTime() : (e.start_at ? new Date(e.start_at).getTime() : 0);
      const isPast = endTs && endTs < now;
      const canReg = !isPast && e.registration_enabled !== false && e.slug;
      const url = canReg
        ? `/events/register/?slug=${encodeURIComponent(e.slug)}`
        : (e.slug ? `/event.html?slug=${encodeURIComponent(e.slug)}` : '/events/');
      const d = formatEventDate(e.start_at);
      out.push({
        id: `ev-${e.id || e.slug || e.title}`,
        scope: 'events',
        category: 'Events',
        icon: ICONS.event,
        title: e.title,
        desc: [d, e.venue || '', e.category || '', e.summary || ''].filter(Boolean).join(' · '),
        badge: isPast ? 'Past' : (canReg ? 'Open' : 'Upcoming'),
        badgeCls: isPast ? 'muted' : (canReg ? 'green' : 'blue'),
        url,
        external: false,
        keywords: `${e.category || ''} ${e.venue || ''} ${e.speaker || ''} ${e.speakers || ''} ${e.event_mode || ''} ${isPast ? 'past completed' : 'upcoming open register'}`
      });
    });

    (data.blogSeries || []).forEach((s) => {
      if (!s || !s.title) return;
      out.push({
        id: `bs-${s.id || s.slug || s.title}`,
        scope: 'blogs',
        category: 'Blog Series',
        icon: ICONS.series,
        title: s.title,
        desc: s.description || 'Explore all articles in this series',
        badge: 'Series',
        badgeCls: 'blue',
        url: s.slug ? `/blog/?series=${encodeURIComponent(s.slug)}` : '/blog/',
        external: false,
        keywords: `blog series ${s.description || ''} ${s.slug || ''}`
      });
    });

    (data.blogs || []).forEach((b) => {
      if (!b || !b.title) return;
      const slug = String(b.slug || '').trim() || String(b.id || '').trim() || String(b.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      out.push({
        id: `bl-${b.id || b.slug || b.title}`,
        scope: 'blogs',
        category: 'Blog Posts',
        icon: ICONS.blog,
        title: b.title,
        desc: [b.author || 'GDG SRU', b.category || b.tag || '', b.description || ''].filter(Boolean).join(' · '),
        badge: 'Article',
        badgeCls: 'muted',
        url: slug ? `/post.html?slug=${encodeURIComponent(slug)}` : '/blog/',
        external: false,
        keywords: `${b.author || ''} ${b.category || ''} ${b.tag || ''} ${b.description || ''} blog article`
      });
    });

    (data.resources || []).forEach((r) => {
      if (!r || !r.title) return;
      const href = safeHref(r.destination_url || r.url);
      out.push({
        id: `rs-${r.id || r.title}`,
        scope: 'resources',
        category: 'Resources',
        icon: ICONS.resource,
        title: r.title,
        desc: [r.category || r.type || '', r.description || ''].filter(Boolean).join(' · '),
        badge: r.category || r.type || 'Link',
        badgeCls: 'blue',
        url: href || '/resources/',
        external: !!href && !href.startsWith('/'),
        keywords: `${r.category || ''} ${r.type || ''} ${r.description || ''} resource learning perk roadmap`
      });
    });

    (data.projects || []).forEach((p) => {
      if (!p || !p.title) return;
      const stack = Array.isArray(p.tech_stack) ? p.tech_stack.join(' ') : String(p.tech_stack || '');
      const target = safeHref(p.demo_url) || safeHref(p.repo_url) || '/projects/';
      out.push({
        id: `pj-${p.id || p.slug || p.title}`,
        scope: 'projects',
        category: 'Projects',
        icon: ICONS.project,
        title: p.title,
        desc: [p.team_names ? `By ${p.team_names}` : '', p.event_title || '', p.summary || ''].filter(Boolean).join(' · '),
        badge: p.featured ? 'Featured' : 'Project',
        badgeCls: p.featured ? 'green' : 'blue',
        url: target,
        external: !!target && !target.startsWith('/'),
        keywords: `${stack} ${p.team_names || ''} ${p.event_title || ''} ${p.summary || ''} project build demo repo`
      });
    });

    return out;
  }

  function loadDynamicContent() {
    if (dynamicLoaded) return Promise.resolve(dynamicItems);
    if (dynamicPromise) return dynamicPromise;
    dynamicLoading = true;
    const loader = window.GDGSearchData?.load
      ? window.GDGSearchData.load()
      : Promise.resolve({ events: [], blogs: [], blogSeries: [], resources: [] });
    dynamicPromise = loader
      .then((data) => {
        dynamicItems = buildDynamicItems(data || {});
        dynamicLoaded = true;
        dynamicLoading = false;
        return dynamicItems;
      })
      .catch(() => {
        dynamicLoading = false;
        dynamicPromise = null;
        return [];
      });
    return dynamicPromise;
  }

  function scoreItem(item, q) {
    if (!q) return 1;
    const title = String(item.title || '').toLowerCase();
    const desc = String(item.desc || '').toLowerCase();
    const kw = String(item.keywords || '').toLowerCase();
    const cat = String(item.category || '').toLowerCase();
    const hay = `${title} ${desc} ${kw} ${cat}`;
    const tokens = q.split(/\s+/).filter(Boolean);
    if (!tokens.every((t) => hay.includes(t))) return 0;
    let score = 10;
    if (title === q) score += 100;
    else if (title.startsWith(q)) score += 60;
    else if (title.includes(q)) score += 35;
    tokens.forEach((t) => {
      if (title.includes(t)) score += 12;
      if (cat.includes(t)) score += 4;
    });
    return score;
  }

  function computeFiltered() {
    const q = (inputEl?.value || '').trim().toLowerCase();
    const allPool = q ? [...dynamicItems, ...COMMANDS] : [...COMMANDS, ...dynamicItems];
    const counts = { all: 0, events: 0, projects: 0, blogs: 0, resources: 0, pages: 0 };
    const matched = [];

    allPool.forEach((item) => {
      const s = scoreItem(item, q);
      if (s > 0) {
        counts.all += 1;
        if (counts[item.scope] != null) counts[item.scope] += 1;
        matched.push({ item, score: s });
      }
    });

    const scoped = matched
      .filter((x) => activeScope === 'all' || x.item.scope === activeScope)
      .sort((a, b) => (q ? b.score - a.score : 0));

    // When idle in "All", show concise preview so the modal stays scannable
    filtered = (!q && activeScope === 'all')
      ? [
          ...COMMANDS.slice(0, 12),
          ...dynamicItems.filter((x) => x.scope === 'events').slice(0, 4),
          ...dynamicItems.filter((x) => x.scope === 'blogs').slice(0, 3),
          ...dynamicItems.filter((x) => x.scope === 'resources').slice(0, 3)
        ]
      : scoped.slice(0, 40).map((x) => x.item);

    updateTabs(counts);
  }

  function updateTabs(counts) {
    if (!tabsEl) return;
    tabsEl.querySelectorAll('[data-cp-scope]').forEach((btn) => {
      const sc = btn.getAttribute('data-cp-scope');
      const active = sc === activeScope;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      const badge = btn.querySelector('b');
      if (badge) badge.textContent = String(counts[sc] || 0);
    });
  }

  function ensureStyles() {
    if (document.getElementById('gdg-cp-styles')) return;
    const style = document.createElement('style');
    style.id = 'gdg-cp-styles';
    style.textContent = `
      #gdg-cp-backdrop {
        position: fixed; inset: 0; z-index: 2147483646;
        background: rgba(8, 9, 12, 0.76);
        backdrop-filter: blur(16px); -webkit-backdrop-filter: blur(16px);
        display: flex; align-items: flex-start; justify-content: center;
        padding: clamp(28px, 9vh, 84px) 16px 24px;
        opacity: 0; pointer-events: none;
        transition: opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }
      #gdg-cp-backdrop.is-open { opacity: 1; pointer-events: auto; }
      #gdg-cp-dialog {
        width: 100%; max-width: 660px;
        background: rgba(20, 22, 27, 0.96);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-radius: 18px;
        box-shadow: 0 28px 70px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.06);
        overflow: hidden;
        display: flex; flex-direction: column;
        transform: translateY(-10px) scale(0.985);
        transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        font-family: "Google Sans Flex", Google Sans, system-ui, -apple-system, sans-serif;
      }
      #gdg-cp-backdrop.is-open #gdg-cp-dialog { transform: translateY(0) scale(1); }
      .gdg-cp-header {
        display: flex; align-items: center; gap: 12px;
        padding: 15px 18px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }
      .gdg-cp-search-icon { width: 20px; height: 20px; color: #4285F4; flex-shrink: 0; }
      .gdg-cp-input {
        flex: 1; min-width: 0;
        background: transparent !important;
        border: none !important;
        box-shadow: none !important;
        outline: none !important;
        border-radius: 0 !important;
        padding: 4px 0 !important;
        margin: 0 !important;
        min-height: 0 !important;
        font: 500 15.5px/1.4 "Google Sans Flex", system-ui, sans-serif !important;
        color: #fff !important;
        caret-color: #4285F4;
      }
      .gdg-cp-input::placeholder { color: rgba(255, 255, 255, 0.45); }
      .gdg-cp-tabs {
        display: flex; align-items: center; gap: 6px;
        padding: 10px 14px;
        overflow-x: auto;
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        scrollbar-width: none;
      }
      .gdg-cp-tabs::-webkit-scrollbar { display: none; }
      .gdg-cp-tab {
        display: inline-flex; align-items: center; gap: 6px;
        padding: 5px 11px; border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.12);
        background: rgba(255, 255, 255, 0.04);
        color: rgba(255, 255, 255, 0.72);
        font: 600 12px/1.2 "Google Sans Flex", system-ui, sans-serif;
        cursor: pointer; white-space: nowrap; flex-shrink: 0;
        transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
      }
      .gdg-cp-tab b {
        font-weight: 700; font-size: 11px;
        color: rgba(255, 255, 255, 0.5);
      }
      .gdg-cp-tab:hover { background: rgba(255, 255, 255, 0.1); color: #fff; }
      .gdg-cp-tab.is-active {
        background: rgba(66, 133, 244, 0.22);
        border-color: rgba(138, 180, 248, 0.55);
        color: #fff;
      }
      .gdg-cp-tab.is-active b { color: #8ab4f8; }
      .gdg-cp-kbd {
        font: 600 11px monospace;
        padding: 3px 7px; border-radius: 6px;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: rgba(255, 255, 255, 0.72);
      }
      .gdg-cp-list {
        max-height: min(410px, 56vh); overflow-y: auto; padding: 8px;
        overscroll-behavior: contain;
      }
      .gdg-cp-list::-webkit-scrollbar { width: 6px; }
      .gdg-cp-list::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.16); border-radius: 99px; }
      .gdg-cp-category {
        font: 600 11.5px "Google Sans Flex", sans-serif;
        color: rgba(255, 255, 255, 0.48);
        padding: 10px 12px 4px;
      }
      .gdg-cp-item {
        display: flex; align-items: center; gap: 12px;
        padding: 10px 12px; border-radius: 11px;
        border: 1px solid transparent;
        cursor: pointer; user-select: none;
        transition: background 0.12s ease, border-color 0.12s ease;
        color: rgba(255, 255, 255, 0.92);
      }
      .gdg-cp-item:hover, .gdg-cp-item.is-active {
        background: rgba(66, 133, 244, 0.18);
        border-color: rgba(66, 133, 244, 0.38);
      }
      .gdg-cp-item-icon {
        width: 30px; height: 30px;
        display: flex; align-items: center; justify-content: center;
        background: rgba(255, 255, 255, 0.06);
        border-radius: 8px; flex-shrink: 0; color: rgba(255, 255, 255, 0.85);
      }
      .gdg-cp-item-body { flex: 1; min-width: 0; }
      .gdg-cp-item-title {
        font: 600 14px/1.25 "Google Sans Flex", sans-serif; color: #fff;
        display: flex; align-items: center; gap: 7px; min-width: 0;
      }
      .gdg-cp-item-title > span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .gdg-cp-badge {
        display: inline-flex; padding: 2px 7px; border-radius: 999px; flex-shrink: 0;
        font: 600 10.5px/1.2 "Google Sans Flex", sans-serif;
        background: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.72);
      }
      .gdg-cp-badge.green { background: rgba(52, 168, 83, 0.22); color: #86efac; }
      .gdg-cp-badge.blue { background: rgba(66, 133, 244, 0.22); color: #93c5fd; }
      .gdg-cp-item-desc {
        font: 400 12px/1.35 system-ui, sans-serif;
        color: rgba(255, 255, 255, 0.56);
        white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        margin-top: 2px;
      }
      .gdg-cp-item-ext { font-size: 11px; opacity: 0.65; flex-shrink: 0; }
      .gdg-cp-footer {
        padding: 10px 16px;
        border-top: 1px solid rgba(255, 255, 255, 0.08);
        display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
        font: 500 12px "Google Sans Flex", system-ui, sans-serif;
        color: rgba(255, 255, 255, 0.48);
        background: rgba(12, 13, 17, 0.6);
      }
      .gdg-cp-hints { display: flex; align-items: center; gap: 12px; }
      .gdg-cp-hints span { display: inline-flex; align-items: center; gap: 4px; }
      .gdg-cp-brand { display: inline-flex; align-items: center; gap: 6px; font-size: 11px; color: rgba(255, 255, 255, 0.68); }
      .gdg-cp-dots { display: inline-flex; gap: 3px; }
      .gdg-cp-dots i { width: 5px; height: 5px; border-radius: 50%; }
      .gdg-cp-dots i:nth-child(1) { background: #4285F4; }
      .gdg-cp-dots i:nth-child(2) { background: #EA4335; }
      .gdg-cp-dots i:nth-child(3) { background: #FBBC04; }
      .gdg-cp-dots i:nth-child(4) { background: #34A853; }
      .gdg-cp-empty { padding: 34px 20px; text-align: center; font: 400 14px system-ui, sans-serif; color: rgba(255, 255, 255, 0.54); }
    `;
    document.head.appendChild(style);
  }

  function createPalette() {
    ensureStyles();
    if (modalEl) return;

    modalEl = document.createElement('div');
    modalEl.id = 'gdg-cp-backdrop';
    modalEl.setAttribute('role', 'dialog');
    modalEl.setAttribute('aria-modal', 'true');
    modalEl.setAttribute('aria-label', 'Search events, blogs, resources, and commands');

    modalEl.innerHTML = `
      <div id="gdg-cp-dialog">
        <div class="gdg-cp-header">
          <svg class="gdg-cp-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8"></circle>
            <path d="m21 21-4.35-4.35"></path>
          </svg>
          <input type="text" class="gdg-cp-input" role="combobox" aria-expanded="true" aria-controls="gdg-cp-listbox" placeholder="Search events, blogs, resources, or pages..." spellcheck="false" autocomplete="off" />
          <kbd class="gdg-cp-kbd">Esc</kbd>
        </div>
        <div class="gdg-cp-tabs" role="group" aria-label="Filter search results">
          ${SCOPES.map(([key, label]) => `<button type="button" class="gdg-cp-tab${key === activeScope ? ' is-active' : ''}" data-cp-scope="${key}" aria-pressed="${key === activeScope ? 'true' : 'false'}">${label} <b>0</b></button>`).join('')}
        </div>
        <div class="gdg-cp-list" id="gdg-cp-listbox" role="listbox"></div>
        <div class="gdg-cp-footer">
          <div class="gdg-cp-hints">
            <span><kbd class="gdg-cp-kbd">↑</kbd><kbd class="gdg-cp-kbd">↓</kbd> navigate</span>
            <span><kbd class="gdg-cp-kbd">↵</kbd> open</span>
          </div>
          <div class="gdg-cp-brand">
            <span class="gdg-cp-dots" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
            <span>GDG on Campus · SR University</span>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modalEl);
    inputEl = modalEl.querySelector('.gdg-cp-input');
    listEl = modalEl.querySelector('.gdg-cp-list');
    tabsEl = modalEl.querySelector('.gdg-cp-tabs');

    modalEl.addEventListener('click', (e) => {
      if (e.target === modalEl) closePalette();
    });

    tabsEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-cp-scope]');
      if (!btn) return;
      activeScope = btn.getAttribute('data-cp-scope');
      selectedIndex = 0;
      computeFiltered();
      renderList();
      updateActive();
      inputEl.focus();
    });

    inputEl.addEventListener('input', () => {
      selectedIndex = 0;
      computeFiltered();
      renderList();
      updateActive();
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (filtered.length) {
          selectedIndex = (selectedIndex + 1) % filtered.length;
          updateActive();
          scrollIntoView();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (filtered.length) {
          selectedIndex = (selectedIndex - 1 + filtered.length) % filtered.length;
          updateActive();
          scrollIntoView();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) execute(filtered[selectedIndex]);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closePalette();
      }
    });
  }

  function renderList() {
    if (!listEl) return;
    if (!filtered.length) {
      const msg = dynamicLoading
        ? 'Loading chapter events, blogs, and resources…'
        : 'No matching results found. Try another keyword or switch tabs.';
      listEl.innerHTML = `<div class="gdg-cp-empty">${escHtml(msg)}</div>`;
      return;
    }

    let lastCat = null;
    let html = '';
    filtered.forEach((cmd, idx) => {
      if (cmd.category !== lastCat) {
        lastCat = cmd.category;
        html += `<div class="gdg-cp-category">${escHtml(cmd.category)}</div>`;
      }
      const isActive = idx === selectedIndex;
      html += `
        <div class="gdg-cp-item ${isActive ? 'is-active' : ''}" id="gdg-cp-opt-${idx}" data-idx="${idx}" role="option" aria-selected="${isActive}">
          <div class="gdg-cp-item-icon">${cmd.icon || ICONS.resource}</div>
          <div class="gdg-cp-item-body">
            <div class="gdg-cp-item-title">
              <span>${escHtml(cmd.title)}</span>
              ${cmd.badge ? `<span class="gdg-cp-badge ${escHtml(cmd.badgeCls || '')}">${escHtml(cmd.badge)}</span>` : ''}
              ${cmd.external ? '<span class="gdg-cp-item-ext" aria-hidden="true">↗</span>' : ''}
            </div>
            <div class="gdg-cp-item-desc">${escHtml(cmd.desc)}</div>
          </div>
        </div>
      `;
    });

    listEl.innerHTML = html;

    listEl.querySelectorAll('.gdg-cp-item').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = parseInt(el.getAttribute('data-idx'), 10);
        if (filtered[idx]) execute(filtered[idx]);
      });
      el.addEventListener('mouseenter', () => {
        selectedIndex = parseInt(el.getAttribute('data-idx'), 10);
        updateActive();
      });
    });
  }

  function updateActive() {
    if (!listEl) return;
    listEl.querySelectorAll('.gdg-cp-item').forEach((item, idx) => {
      const active = idx === selectedIndex;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-selected', String(active));
    });
    if (inputEl) {
      if (filtered.length && filtered[selectedIndex]) {
        inputEl.setAttribute('aria-activedescendant', `gdg-cp-opt-${selectedIndex}`);
      } else {
        inputEl.removeAttribute('aria-activedescendant');
      }
    }
  }

  function scrollIntoView() {
    if (!listEl) return;
    const active = listEl.querySelector('.gdg-cp-item.is-active');
    if (active) {
      const reduced = window.GDGMotion?.isReduced ? window.GDGMotion.isReduced() : false;
      active.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    }
  }

  function execute(cmd) {
    closePalette();
    if (cmd.action) {
      cmd.action();
    } else if (cmd.url) {
      if (cmd.external) window.open(cmd.url, '_blank', 'noopener,noreferrer');
      else window.location.assign(cmd.url);
    }
  }

  function openPalette(initialScope) {
    lastActiveElement = document.activeElement;
    createPalette();
    isOpen = true;
    activeScope = (initialScope && SCOPES.some(([k]) => k === initialScope)) ? initialScope : 'all';
    modalEl.classList.add('is-open');
    inputEl.value = '';
    selectedIndex = 0;
    computeFiltered();
    renderList();
    updateActive();
    requestAnimationFrame(() => inputEl.focus());
    loadDynamicContent().then(() => {
      if (isOpen) {
        computeFiltered();
        renderList();
        updateActive();
      }
    });
  }

  function closePalette() {
    if (!modalEl || !isOpen) return;
    isOpen = false;
    modalEl.classList.remove('is-open');
    if (inputEl) inputEl.blur();
    if (lastActiveElement && typeof lastActiveElement.focus === 'function') {
      try { lastActiveElement.focus(); } catch (_) {}
    }
  }

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      if (isOpen) closePalette();
      else openPalette();
      return;
    }
    if (e.key === '/' && !isOpen) {
      const ae = document.activeElement;
      const tag = ae ? ae.tagName.toLowerCase() : '';
      if (!['input', 'textarea', 'select'].includes(tag) && !(ae && ae.isContentEditable)) {
        e.preventDefault();
        openPalette();
      }
    }
  });

  window.gdgCommandPalette = {
    open: openPalette,
    close: closePalette
  };
})();
