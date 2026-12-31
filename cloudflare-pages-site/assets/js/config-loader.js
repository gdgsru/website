/* Runtime integration for the preserved GDG SRU homepage.
   This file updates destinations and live data only; it does not rewrite the source HTML or CSS. */
(() => {
  'use strict';
  if (window.__GDG_CONFIG_LOADER_READY__) return;
  window.__GDG_CONFIG_LOADER_READY__ = true;
  const siteDefaults = () => window.GDG_SITE_DEFAULTS || {};
  const DEFAULTS = () => siteDefaults().socials || [];

  const isMultiPage = () => document.body.dataset.multipage === 'true' || window.GDG_MULTIPAGE === true;
  const currentRouteKey = () => isMultiPage() ? (window.GDG_CURRENT_ROUTE?.() || document.body.dataset.route || 'home') : ((location.hash.slice(1).split('/')[0] || 'home'));
  const PAGE_HASHES = {
    home: '#home', events: '#events', 'event-register': '#events', register: '#events',
    team: '#team', blogs: '#blogs', blog: '#blogs',
    join: '#join', contact: '#join', certificates: '#certificates', leaderboard: '#leaderboard',
    perks: '#perks', resources: '#perks', privacy: '#privacy', about: '#home', gallery: '#events'
  };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const safeUrl = value => { try { const u = new URL(String(value || '')); return ['http:', 'https:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  const getSetting = (values, key) => {
    let value = values?.[key];
    if (typeof value === 'string' && value.startsWith('"') && value.endsWith('"')) { try { value = JSON.parse(value); } catch { /* keep source */ } }
    return value;
  };
  const _queryCache = new Map();
  let _certTemplateCache = null;
  let _certEnginePromise = null;
  function fetchCached(key, fetcher, ttlMs = 60000) {
    const hit = _queryCache.get(key);
    const now = Date.now();
    if (hit && (now - hit.time < ttlMs)) return hit.promise;
    const promise = Promise.resolve().then(fetcher).catch(err => {
      _queryCache.delete(key);
      throw err;
    });
    _queryCache.set(key, { time: now, promise });
    return promise;
  }
  const DEFAULT_BLOG_SERIES = (window.GDG_SITE_DEFAULTS && window.GDG_SITE_DEFAULTS.blogSeries) || [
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

  const SEED_BLOG_ENTRIES = (window.GDG_SITE_DEFAULTS && window.GDG_SITE_DEFAULTS.blogEntries) || [
    {
      id: '22222222-2222-2222-2222-222222222201',
      slug: 'architecting-gdg-sru',
      reading_time_min: 6,
      series_id: '11111111-1111-1111-1111-111111111101',
      title: 'Architecting GDG SRU: From Zero to Cloudflare & Supabase',
      description: 'How we designed the modern platform, real-time leaderboard, and service worker shell.',
      author: 'Narayan Bora',
      category: 'Architecture',
      external_url: 'https://github.com/gdgsru',
      featured: true,
      tag: 'Part 01',
      sort_order: 1,
      status: 'published'
    },
    {
      id: '22222222-2222-2222-2222-222222222202',
      slug: 'dynamic-certificate-studio-engine',
      reading_time_min: 5,
      series_id: '11111111-1111-1111-1111-111111111101',
      title: 'Designing the Dynamic Certificate Studio Engine',
      description: 'Generating cryptographically signed certificates on-the-fly with HTML5 Canvas and QR validation.',
      author: 'Tech Team',
      category: 'Design Systems',
      external_url: 'https://gdgsru.pages.dev/certificates/',
      featured: false,
      tag: 'Part 02',
      sort_order: 2,
      status: 'published'
    },
    {
      id: '22222222-2222-2222-2222-222222222203',
      slug: 'offline-first-pwa-campus-wifi',
      reading_time_min: 5,
      series_id: '11111111-1111-1111-1111-111111111101',
      title: 'Offline-First PWA on Campus Wi-Fi',
      description: 'Caching core shells and assets so attendees never lose access during workshops.',
      author: 'Shivank',
      category: 'Web Performance',
      external_url: 'https://gdgsru.pages.dev/',
      featured: false,
      tag: 'Part 03',
      sort_order: 3,
      status: 'published'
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

  function fetchBlogs(client) {
    if (!client) return Promise.resolve({ data: SEED_BLOG_ENTRIES, error: null });
    return fetchCached('blogs', async () => {
      const fullCols = 'id,title,author,description,image_url,category,external_url,series_id,featured,sort_order,created_at,slug,body_md,reading_time_min,published_at';
      const legacyCols = 'id,title,author,description,image_url,category,external_url,series_id,featured,sort_order,created_at';
      try {
        const r = await client.from('public_blog_list')
          .select(fullCols)
          .order('featured', { ascending: false })
          .order('sort_order')
          .order('created_at', { ascending: false });
        if (!r.error && Array.isArray(r.data)) return r;
        if (r.error && (r.error.code === '42703' || /column .* does not exist|schema cache/i.test(r.error.message || ''))) {
          const rLeg = await client.from('public_blog_list')
            .select(legacyCols)
            .order('featured', { ascending: false })
            .order('sort_order')
            .order('created_at', { ascending: false });
          if (!rLeg.error && Array.isArray(rLeg.data)) return rLeg;
        }
      } catch (e) {}
      try {
        const r2 = await client.from('blog_entries')
          .select(legacyCols)
          .eq('status', 'published')
          .order('featured', { ascending: false })
          .order('sort_order')
          .order('created_at', { ascending: false });
        if (!r2.error && Array.isArray(r2.data)) return r2;
      } catch (e) {}
      return { data: SEED_BLOG_ENTRIES, error: null };
    });
  }
  function fetchEvents(client) {
    if (!client) return Promise.resolve({ data: [], error: null });
    return fetchCached('events', async () => {
      const fullCols = 'id,title,slug,category,summary,description,image_url,banner_url,start_at,end_at,timezone,event_tier,event_mode,accent_color,venue,join_link,online_url,speakers,speaker,rsvp_url,registration_url,syllabus_url,discord_channel_url,resource_url,calendar_enabled,certificates_ready,program_milestones,featured,pinned_next_session,rsvp_platform,registration_enabled,max_capacity,custom_questions,prerequisites,slides_url,recording_url,repo_url,recap_summary,attendee_count,takeaways,gallery_urls';
      const midCols = 'id,title,slug,category,summary,description,image_url,banner_url,start_at,end_at,timezone,event_tier,event_mode,accent_color,venue,join_link,online_url,speakers,speaker,rsvp_url,registration_url,syllabus_url,discord_channel_url,resource_url,calendar_enabled,certificates_ready,program_milestones,featured,pinned_next_session,rsvp_platform,registration_enabled,max_capacity,custom_questions';
      const legacyCols = 'id,title,slug,category,summary,description,image_url,banner_url,start_at,end_at,timezone,event_tier,event_mode,accent_color,venue,join_link,online_url,speakers,speaker,rsvp_url,registration_url,syllabus_url,discord_channel_url,resource_url,calendar_enabled,certificates_ready,program_milestones,featured,pinned_next_session,rsvp_platform';
      const res = await client.from('public_event_list').select(fullCols).order('start_at', { ascending: true });
      if (!res.error) return res;
      if (res.error && (res.error.code === '42703' || /column .* does not exist|schema cache/i.test(res.error.message || ''))) {
        const res2 = await client.from('public_event_list').select(midCols).order('start_at', { ascending: true });
        if (!res2.error) return res2;
        return client.from('public_event_list').select(legacyCols).order('start_at', { ascending: true });
      }
      return res;
    });
  }
  function fetchRegistrationCounts(client) {
    if (!client) return Promise.resolve({});
    return fetchCached('reg_counts', async () => {
      try {
        const { data, error } = await client.rpc('get_event_registration_counts');
        if (error || !Array.isArray(data)) return {};
        return Object.fromEntries(data.map((r) => [r.event_id, Number(r.confirmed_count || 0)]));
      } catch {
        return {};
      }
    }, 15000);
  }
  let _regScriptPromise = null;
  function ensureEventRegisterReady() {
    if (window.GDGEventRegister) return Promise.resolve(true);
    if (_regScriptPromise) return _regScriptPromise;
    _regScriptPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = '/assets/js/event-register.js?v=20261223-ux1';
      s.async = true;
      s.onload = () => resolve(!!window.GDGEventRegister);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
    return _regScriptPromise;
  }
  function fetchBlogSeries(client) {
    if (!client) return Promise.resolve({ data: DEFAULT_BLOG_SERIES, error: null });
    return fetchCached('blog_series', async () => {
      try {
        const r = await client.from('public_blog_series')
          .select('id,title,description,color,slug,sort_order')
          .order('sort_order');
        if (!r.error && Array.isArray(r.data)) return r;
      } catch (e) {}
      try {
        const r2 = await client.from('blog_series')
          .select('id,title,description,color,slug,sort_order')
          .eq('status', 'published')
          .order('sort_order');
        if (!r2.error && Array.isArray(r2.data)) return r2;
      } catch (e) {}
      return { data: DEFAULT_BLOG_SERIES, error: null };
    });
  }
  function fetchResources(client) {
    if (!client) return Promise.resolve({ data: DEFAULT_RESOURCES, error: null });
    return fetchCached('resources', async () => {
      const richCols = 'id,title,description,category,resource_type,kind,destination_url,image_url,access_type,eligibility,limitations,featured,sort_order,last_verified_at,review_status,updated_at';
      const baseCols = 'id,title,description,category,resource_type,kind,destination_url,image_url,access_type,eligibility,limitations,featured,sort_order';
      for (const cols of [richCols, baseCols]) {
        for (const tbl of ['public_resource_list', 'resources']) {
          try {
            let q = client.from(tbl).select(cols);
            if (tbl === 'resources') q = q.eq('status', 'published');
            const r = await q.order('featured', { ascending: false }).order('sort_order').order('created_at', { ascending: false });
            if (!r.error && (r.data || []).length > 0) return r;
          } catch (e) {}
        }
      }
      return { data: DEFAULT_RESOURCES, error: null };
    });
  }
  function fetchProjects(client) {
    if (!client) return Promise.resolve({ data: [], error: null });
    return fetchCached('projects', async () => {
      try {
        const r = await client.from('public_projects')
          .select('id,title,slug,summary,description,tech_stack,team_names,event_id,event_title,event_slug,repo_url,demo_url,cover_url,accent_color,featured,sort_order,created_at,updated_at')
          .order('featured', { ascending: false })
          .order('sort_order')
          .order('created_at', { ascending: false });
        if (!r.error) return r;
      } catch (e) {}
      try {
        const r2 = await client.from('projects')
          .select('id,title,slug,summary,description,tech_stack,team_names,event_id,repo_url,demo_url,cover_url,accent_color,featured,sort_order,created_at,updated_at')
          .eq('status', 'published')
          .order('featured', { ascending: false })
          .order('sort_order')
          .order('created_at', { ascending: false });
        if (!r2.error) return r2;
      } catch (e) {}
      return { data: [], error: null };
    });
  }
  window.GDGFetchProjects = () => fetchProjects(currentClient || window.supabaseClient || null);
  function fetchLeaderboard(client) {
    return fetchCached('leaderboard', () =>
      Promise.all([
        client.from('public_main_leaderboard').select('period_id,period_title,student_name,points,rank').order('rank').limit(1000),
        client.from('leaderboard_periods').select('id,title,period_type,starts_on,ends_on').eq('enabled', true).eq('published', true).order('starts_on', {ascending: false}),
        client.from('public_sponsored_leaderboards').select('leaderboard_id,title,program_name,period_label,student_name,points,rank,leaderboard_sort_order').order('leaderboard_sort_order').order('rank')
      ])
    );
  }
  function syncPathToHash() {
    if (isMultiPage()) {
      const path = location.pathname.replace(/\/+$/, '') || '/';
      const url = new URL(location.href);
      const regDetail = path.match(/^\/events\/register(?:\/([^/]+))?$/);
      if (document.body.dataset.route === 'event-register' || regDetail) {
        const slug = url.searchParams.get('slug') || (regDetail && regDetail[1] ? decodeURIComponent(regDetail[1]) : '');
        if (slug) window.__GDG_EVENT_SLUG = slug;
        return;
      }
      const eventDetail = path.match(/^\/events\/([^/]+)$/);
      if (document.body.dataset.route === 'event-detail' || eventDetail) {
        const slug = url.searchParams.get('slug') || (eventDetail ? decodeURIComponent(eventDetail[1]) : '');
        if (slug) window.__GDG_EVENT_SLUG = slug;
      }
      const verify = path.match(/^\/verify\/([^/]+)$/);
      if (document.body.dataset.route === 'verify') window.__GDG_VERIFICATION_CODE = url.searchParams.get('code') || (verify ? decodeURIComponent(verify[1]) : '');
      return;
    }
    const path = location.pathname.replace(/\/+$/, '') || '/';
    const dispatchRoute = () => {
      const dispatch = () => setTimeout(() => window.dispatchEvent(new HashChangeEvent('hashchange')), 0);
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', dispatch, { once: true });
      else dispatch();
    };
    const eventDetail = path.match(/^\/events\/([^/]+)$/);
    if (eventDetail) {
      try { window.__GDG_EVENT_SLUG = decodeURIComponent(eventDetail[1]); }
      catch { window.__GDG_EVENT_SLUG = eventDetail[1]; }
      if (location.hash !== '#events') {
        history.replaceState(null, '', `${location.pathname}${location.search}#events`);
        dispatchRoute();
      }
      return;
    }
    if (path.startsWith('/events/')) {
      window.__GDG_INVALID_EVENT_ROUTE = true;
      if (location.hash !== '#404') {
        history.replaceState(null, '', `${location.pathname}${location.search}#404`);
        dispatchRoute();
      }
      return;
    }
    if (path === '/mission-control' || path.startsWith('/mission-control/')) return;
    let target = '';
    const verify = path.match(/^\/verify\/([^/]+)$/);
    if (verify) target = `#verify/${encodeURIComponent(decodeURIComponent(verify[1]))}`;
    else {
      const map = { '/': '#home', '/events': '#events', '/team': '#team', '/blog': '#blogs', '/join': '#join', '/contact': '#join', '/about': '#home', '/gallery': '#events', '/certificates': '#certificates', '/verify': '#verify', '/leaderboard': '#leaderboard', '/perks': '#perks', '/resources': '#perks', '/privacy': '#privacy' };
      target = map[path] || '';
    }
    if (target && location.hash !== target) {
      history.replaceState(null, '', `${location.pathname}${location.search}${target}`);
      dispatchRoute();
    }
  }
  function pageHashFor(raw, dataPage) {
    const full = String(dataPage || raw || '').replace(/^#/, '');
    const key = full.split('/')[0];
    if (isMultiPage()) return window.GDG_ROUTE_HREF?.(full) || window.GDG_ROUTE_HREF?.(key) || '';
    return PAGE_HASHES[key] || (key === 'verify' ? '#verify' : ['tracks', 'projects', 'roadmaps', 'first-pr', 'speak', 'alumni', 'gallery'].includes(key) ? '#events' : '');
  }
  function setRouteLink(anchor) {
    const dataPage = anchor.dataset.menuPage;
    const raw = anchor.getAttribute('href') || '';
    const hash = pageHashFor(raw, dataPage);
    if (hash) anchor.setAttribute('href', hash);
  }
  const PAGE_VISIBILITY_ROUTES = {
    events: ['/events/', '/events'],
    events_register: ['/events/register/', '/events/register'],
    blog: ['/blog/', '/blog'],
    projects: ['/projects/', '/projects'],
    resources: ['/resources/', '/resources', '/perks/', '/perks'],
    team: ['/team/', '/team'],
    join: ['/join/', '/join'],
    certificates: ['/certificates/', '/certificates'],
    verify: ['/verify/', '/verify'],
    leaderboard: ['/leaderboard/', '/leaderboard'],
    member_badge: ['/member-badge/', '/member-badge'],
    members: ['/members/', '/members'],
    easter_eggs: ['/easter-eggs/', '/easter-eggs'],
    wheel: ['/wheel/', '/wheel'],
    privacy: ['/privacy/', '/privacy']
  };
  const PAGE_META = {
    events: { href: '/events/', label: 'Events', icon: '▦', desc: 'Workshops, meetups, and what’s coming up', defNav: true, defMenu: true },
    events_register: { href: '/events/register/', label: 'Register', icon: '↗', desc: 'RSVP for upcoming sessions & get your QR pass', defNav: false, defMenu: false },
    blog: { href: '/blog/', label: 'Blog', icon: '✳', desc: 'Ideas, stories, and things worth sharing', defNav: true, defMenu: true },
    projects: { href: '/projects/', label: 'Projects', icon: '◈', desc: 'Student-built apps, demos, and open-source tools', defNav: false, defMenu: false },
    resources: { href: '/resources/', label: 'Resources', icon: '✦', desc: 'Curated learning links, files, and developer perks', defNav: false, defMenu: true },
    team: { href: '/team/', label: 'Team', icon: '♧', desc: 'Meet the students building the community', defNav: true, defMenu: true },
    join: { href: '/join/', label: 'Join', icon: '↗', desc: 'Find your people and get involved', defNav: false, defMenu: true },
    certificates: { href: '/certificates/', label: 'Certificates', icon: '✓', desc: 'Your certificates and learning milestones', defNav: true, defMenu: true },
    verify: { href: '/verify/', label: 'Verify', icon: '✓', desc: 'Verify an official GDG SRU certificate ID', defNav: false, defMenu: false },
    leaderboard: { href: '/leaderboard/', label: 'Leaderboard', icon: '✦', desc: 'Celebrate contributions and community impact', defNav: false, defMenu: true },
    member_badge: { href: '/member-badge/', label: 'Member Pass', icon: '◉', desc: 'Design your official chapter member pass', defNav: false, defMenu: false },
    members: { href: '/members/', label: 'Members', icon: '☺', desc: 'Explore verified member profiles & passes', defNav: false, defMenu: false },
    easter_eggs: { href: '/easter-eggs/', label: 'Easter Eggs', icon: '★', desc: 'Launch-day hunt rules and live updates', defNav: false, defMenu: false },
    wheel: { href: '/wheel/', label: 'Prize Wheel', icon: '◎', desc: 'Live spin wheel draw for hunt winners', defNav: false, defMenu: false },
    privacy: { href: '/privacy/', label: 'Privacy', icon: '§', desc: 'Chapter privacy notice and data practices', defNav: false, defMenu: false }
  };
  function parsePageVisibility(settings) {
    let raw = getSetting(settings, 'page_visibility');
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = null; } }
    const pages = (raw && typeof raw.pages === 'object' && raw.pages) ? raw.pages : {};
    const nav = (raw && typeof raw.nav === 'object' && raw.nav) ? raw.nav : {};
    const menu = (raw && typeof raw.menu === 'object' && raw.menu) ? raw.menu : {};
    const message = (raw && typeof raw.message === 'string') ? raw.message.trim() : '';
    return { pages, nav, menu, message };
  }
  function isPageVisible(key, settings) {
    const { pages } = parsePageVisibility(settings);
    if (typeof pages[key] === 'boolean') return pages[key];
    if (key === 'leaderboard') {
      const lbEnabled = getSetting(settings, 'leaderboard_enabled');
      if (lbEnabled === false || (lbEnabled === undefined && siteDefaults().leaderboardEnabled === false)) return false;
    }
    return true;
  }
  function isShownIn(key, slot, settings) {
    if (!isPageVisible(key, settings)) return false;
    const { nav, menu } = parsePageVisibility(settings);
    const map = slot === 'nav' ? nav : menu;
    const meta = PAGE_META[key];
    if (typeof map[key] === 'boolean') return map[key];
    return meta ? (slot === 'nav' ? !!meta.defNav : !!meta.defMenu) : true;
  }
  function detectVisibilityKey() {
    const p = (location.pathname || '/').replace(/\/+$/, '') || '/';
    if (p === '/' || p === '/admin' || p.startsWith('/admin/')) return '';
    if (p === '/events/register' || p.startsWith('/events/register/')) return 'events_register';
    if (p === '/events' || p.startsWith('/events/')) return 'events';
    if (p === '/blog' || p.startsWith('/blog/')) return 'blog';
    if (p === '/projects' || p.startsWith('/projects/')) return 'projects';
    if (p === '/resources' || p.startsWith('/resources/') || p === '/perks' || p.startsWith('/perks/')) return 'resources';
    if (p === '/team' || p.startsWith('/team/')) return 'team';
    if (p === '/join' || p.startsWith('/join/')) return 'join';
    if (p === '/certificates' || p.startsWith('/certificates/')) return 'certificates';
    if (p === '/verify' || p.startsWith('/verify/')) return 'verify';
    if (p === '/leaderboard' || p.startsWith('/leaderboard/')) return 'leaderboard';
    if (p === '/member-badge' || p.startsWith('/member-badge/')) return 'member_badge';
    if (p === '/members' || p.startsWith('/members/')) return 'members';
    if (p === '/easter-eggs' || p.startsWith('/easter-eggs/')) return 'easter_eggs';
    if (p === '/wheel' || p.startsWith('/wheel/')) return 'wheel';
    if (p === '/privacy' || p.startsWith('/privacy/')) return 'privacy';
    return '';
  }
  function enforcePageVisibility(settings) {
    const key = detectVisibilityKey();
    if (!key || isPageVisible(key, settings)) return false;
    const { message } = parsePageVisibility(settings);
    const bodyText = message || 'This page is currently turned off by the chapter team. Check back soon or explore other sections.';
    const mount = $('main') || $('#app') || document.body;
    if (!mount) return true;
    document.body.dataset.pageHidden = key;
    if (!document.querySelector('meta[name="robots"]')) {
      const m = document.createElement('meta');
      m.name = 'robots';
      m.content = 'noindex,nofollow';
      document.head.appendChild(m);
    } else {
      document.querySelector('meta[name="robots"]').setAttribute('content', 'noindex,nofollow');
    }
    mount.innerHTML = `<section style="max-width:560px;margin:clamp(64px,12vh,120px) auto;padding:36px 28px;border:1px solid rgba(15,23,42,.12);border-radius:16px;background:var(--cd,#fff);color:var(--ink,#111827);text-align:center;box-shadow:0 8px 28px rgba(15,23,42,.06);font-family:inherit">
      <div style="display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:#fef7e0;color:#b06000;font-size:12px;font-weight:700;margin-bottom:14px">Temporarily Unavailable</div>
      <h1 style="margin:0 0 10px;font-size:26px;font-weight:700;letter-spacing:-0.02em;color:inherit">Page not currently public</h1>
      <p style="margin:0 0 22px;font-size:15px;line-height:1.55;opacity:.78">${esc(bodyText)}</p>
      <a href="/" style="display:inline-flex;align-items:center;gap:6px;padding:10px 20px;border-radius:999px;background:#1a73e8;color:#fff;font-size:14px;font-weight:600;text-decoration:none">← Back to Home</a>
    </section>`;
    return true;
  }
  function rewriteNavigation() {
    // Retire the old public Lead Console link; Mission Control is opened by URL only.
    $$('a[href="/admin.html"], a[href="/admin"], a[href="/portal"], a[href="/portal.html"]').forEach(a => a.remove());

    const curPath = (location.pathname || '/').replace(/\/+$/, '') || '/';
    const headerNav = $('header#hd nav#lk') || $('header nav.lk');
    const menuNav = $('#mg') || $('.menu-links');

    // 1. Apply Public visibility across all header, drawer & footer links
    Object.entries(PAGE_VISIBILITY_ROUTES).forEach(([key, paths]) => {
      const pubOn = isPageVisible(key, currentSettings);
      if (!pubOn) {
        paths.forEach((p) => {
          $$(`a[href="${p}"], a[href^="${p}?"], [data-menu-page="${key}"]`).forEach((el) => {
            if (el.closest('header, nav, #mo, .menu-overlay, footer')) el.style.setProperty('display', 'none', 'important');
          });
        });
      }
    });

    // 2. Apply independent Nav Bar & Menu Drawer toggles (show, hide, or dynamically inject)
    Object.entries(PAGE_META).forEach(([key, meta]) => {
      const paths = PAGE_VISIBILITY_ROUTES[key] || [meta.href];
      const matchSel = paths.map((p) => `a[href="${p}"], a[href^="${p}?"]`).join(', ');
      const showNav = isShownIn(key, 'nav', currentSettings);
      const showMenu = isShownIn(key, 'menu', currentSettings);

      if (headerNav) {
        let link = headerNav.querySelector(matchSel);
        if (showNav) {
          if (!link) {
            link = document.createElement('a');
            link.href = meta.href;
            link.textContent = meta.label;
            link.dataset.pvKey = key;
            if (curPath === meta.href.replace(/\/+$/, '')) link.classList.add('on');
            headerNav.appendChild(link);
          } else {
            link.style.removeProperty('display');
          }
        } else if (link) {
          link.style.setProperty('display', 'none', 'important');
        }
      }

      if (menuNav) {
        let mLink = menuNav.querySelector(matchSel);
        if (showMenu) {
          if (!mLink) {
            mLink = document.createElement('a');
            mLink.href = meta.href;
            mLink.dataset.menuPage = key;
            mLink.dataset.pvKey = key;
            mLink.setAttribute('onclick', 'if(typeof mo==="function")mo(0)');
            if (curPath === meta.href.replace(/\/+$/, '')) mLink.setAttribute('aria-current', 'page');
            mLink.innerHTML = `<span class="menu-num">00</span><span class="menu-label"><span class="menu-page-icon" aria-hidden="true">${esc(meta.icon)}</span>${esc(meta.label)}</span><span class="menu-desc">${esc(meta.desc)}</span><span class="menu-arrow" aria-hidden="true">↗</span>`;
            menuNav.appendChild(mLink);
          } else {
            mLink.style.removeProperty('display');
          }
        } else if (mLink) {
          mLink.style.setProperty('display', 'none', 'important');
        }
      }
    });

    // Renumber visible Menu drawer items cleanly (01, 02, 03...)
    if (menuNav) {
      let idx = 1;
      $$('a', menuNav).forEach((a) => {
        if (a.style.display === 'none') return;
        const num = a.querySelector('.menu-num');
        if (num) num.textContent = String(idx).padStart(2, '0');
        a.style.setProperty('--i', String(idx - 1));
        idx++;
      });
    }

    const joinButton = $('header .rg');
    if (joinButton) joinButton.setAttribute('href', isMultiPage() ? '/join/' : '#join');
    // Retired destinations inside existing cards/CTAs must not open removed mini-sites.
    // Keep ordinary section anchors untouched; only known page-route links are rewritten.
    $$('a[href^="#"]').forEach(setRouteLink);
    if (!isMultiPage() && window.__GDG_EVENT_SLUG && /^\/events\/[^/]+$/.test(location.pathname)) {
      $$('a[href="#events"]').forEach(a => a.setAttribute('href', '/events'));
    }
    // In-page links intentionally remain hash links so the original SPA transitions keep working.
  }
  function siteLinkKey(href) {
    try {
      const u = new URL(href, location.origin), host = u.hostname.toLowerCase();
      if (host === 'discord.gg' || host.endsWith('.discord.com') || host === 'discord.com') return 'discord';
      if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram';
      if (host === 'linkedin.com' || host.endsWith('.linkedin.com')) return 'linkedin';
      if (host === 'github.com' || host.endsWith('.github.com')) return 'github';
      if (host === 'x.com' || host === 'twitter.com') return 'x';
      if (host === 'gdg.community.dev') return 'gdg';
    } catch { /* not an absolute link */ }
    return '';
  }
  function rewriteSettingsLinks(socials, email) {
    const byKey = new Map(socials.map(s => [s.key, s]));
    $$('a[href]').forEach(a => {
      const raw = a.getAttribute('href') || '';
      if (raw.startsWith('mailto:') && email) {
        const address = raw.slice(7).split('?')[0].trim().toLowerCase();
        if (['gdgoc@sru.edu.in', 'gdg@sru.edu.in'].includes(address) || a.dataset.gdgContactEmail === 'primary') {
          const suffix = raw.includes('?') ? raw.slice(raw.indexOf('?')) : '';
          a.dataset.gdgContactEmail = 'primary';
          a.setAttribute('href', `mailto:${email}${suffix}`);
        }
      }
      const key = a.dataset.gdgSocialKey || siteLinkKey(raw);
      if (!key) return;
      a.dataset.gdgSocialKey = key;
      const item = byKey.get(key);
      if (!item || item.enabled === false || !safeUrl(item.url)) { a.hidden = true; return; }
      a.hidden = false;
      a.setAttribute('href', safeUrl(item.url));
      if (key === 'discord' && a.id === 'hero-discord-btn') {
        const first = a.childNodes[0];
        if (first && first.nodeType === Node.TEXT_NODE) first.nodeValue = 'Join the Community ';
      }
    });
    if (email) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent || ['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT'].includes(parent.tagName)) return NodeFilter.FILTER_REJECT;
          return (node.nodeValue.includes('gdgoc@sru.edu.in') || node.nodeValue.includes('gdg@sru.edu.in')) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      });
      const nodes = []; let n; while ((n = walker.nextNode())) nodes.push(n);
      nodes.forEach(node => { node.nodeValue = node.nodeValue.replaceAll('gdgoc@sru.edu.in', email).replaceAll('gdg@sru.edu.in', email); });
    }
  }
  function renderJoinSocialCards(socials) {
    const grid = $('.page-join > .card.pp > .grid');
    if (!grid) return;
    const active = socials.filter(item => item.enabled !== false && safeUrl(item.url))
      .sort((a, b) => (Number(a.sort_order) || 999) - (Number(b.sort_order) || 999));
    if (!active.length) {
      grid.innerHTML = '<p class="muted">Community links will appear here when configured.</p>';
      return;
    }
    const colors = ['b', 'r', 'y', 'g'];
    grid.classList.add('g16-row');
    grid.innerHTML = active.map((item, i) => {
      const url = safeUrl(item.url);
      const rawLbl = (item.label || '').toLowerCase();
      let icon = 'users';
      if (/discord/i.test(rawLbl)) icon = 'chat';
      else if (/github|code|repo/i.test(rawLbl)) icon = 'code';
      else if (/linkedin|network/i.test(rawLbl)) icon = 'users';
      else if (/instagram|photo/i.test(rawLbl)) icon = 'spark';
      else if (/twitter|x/i.test(rawLbl)) icon = 'spark';
      const isChapter = /google developer group|gdg/i.test(item.label || '');
      const nm = isChapter ? 'GDG on Campus' : (item.label || 'Community link');
      const actionLabel = /discord/i.test(nm) ? 'Join Discord' : /github/i.test(nm) ? 'View GitHub' : /linkedin/i.test(nm) ? 'Connect on LinkedIn' : isChapter ? 'Open Chapter Page' : `Visit ${nm}`;
      return GDG16.info({
        key: colors[i % colors.length],
        icon: icon,
        title: nm,
        text: item.description || `Connect with the chapter on ${nm}.`,
        actions: [{ label: actionLabel, href: url, ext: 1 }]
      });
    }).join('');
  }
  function applySecondaryContactEmail(value = currentSecondaryContactEmail) {
    const root = $('.join-contact-section, #contact-the-chapter');
    if (!root) return;
    const email = String(value || '').trim();
    const existing = $('#gdg-secondary-contact-email', root);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { existing?.remove(); return; }
    const primaryLink = $('a[href^="mailto:"]', root);
    const primary = primaryLink?.getAttribute('href')?.slice(7).split('?')[0].toLowerCase();
    if (primary === email.toLowerCase()) { existing?.remove(); return; }
    const row = existing || document.createElement('p');
    row.id = 'gdg-secondary-contact-email';
    row.style.cssText = 'margin:8px 0;color:var(--mut, #68778a)';
    row.innerHTML = `Additional email: <a href="mailto:${esc(email)}" style="text-decoration:underline">${esc(email)}</a>`;
    if (!existing) {
      if (primaryLink?.closest('p')) primaryLink.closest('p').insertAdjacentElement('afterend', row);
      else root.appendChild(row);
    }
  }
  function renderHomeTracks(settings) {
    const box = $('#home-tracks');
    if (!box || !window.GDG16) return;
    const saved = getSetting(settings, 'home_tracks');
    const list = (Array.isArray(saved) && saved.length ? saved : (siteDefaults().homeTracks || []))
      .filter(t => t && String(t.label || '').trim());
    box.innerHTML = window.GDG16.trackRow(list.map((t, i) => [
      ['b', 'r', 'y', 'g'].includes(t.color) ? t.color : ['b', 'r', 'y', 'g'][i % 4],
      String(t.label).trim(), String(t.description || '').trim()
    ]));
  }
  /* ── Global Announcement Bar Studio (Zero Layout Jump & Versioned Dismissal) ── */
  function ensureAnnouncementStyles() {
    if (document.getElementById('gdg-announcement-styles')) return;
    const style = document.createElement('style');
    style.id = 'gdg-announcement-styles';
    style.textContent = `
      :root { --announcement-h: 0px; }
      @keyframes gdgMeshFlow {
        0% { background-position: 0% 50%; }
        50% { background-position: 100% 50%; }
        100% { background-position: 0% 50%; }
      }
      @keyframes gdgPulseBeacon {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.35; transform: scale(1.3); }
      }
      .gdg-announcement-bar {
        background: linear-gradient(180deg, rgba(8, 12, 24, 0.22) 0%, rgba(8, 12, 24, 0.55) 100%),
                    linear-gradient(90deg, #1A73E8 0%, #6366F1 26%, #EA4335 60%, #FBBC04 84%, #34A853 100%);
        background-size: 240% 240%;
        animation: gdgMeshFlow 16s ease infinite;
        color: #ffffff;
        border-bottom: 1px solid rgba(255, 255, 255, 0.22);
        box-shadow: 0 4px 20px -2px rgba(26, 115, 232, 0.28);
        font: 500 13px/1.4 var(--f-body, system-ui, -apple-system, sans-serif);
        padding: 8.5px 16px;
        position: relative;
        z-index: 100;
        box-sizing: border-box;
      }
      .gdg-announcement-bar[hidden] { display: none !important; }
      .gdg-announcement-wrap {
        max-width: 1220px;
        margin: 0 auto;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        flex-wrap: wrap;
        text-align: center;
      }
      .gdg-announcement-badge {
        display: inline-flex;
        align-items: center;
        gap: 6.5px;
        padding: 3px 10px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.42);
        border: 1px solid rgba(255, 255, 255, 0.32);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: #ffffff;
        font: 800 10.5px/1 var(--f-mono, monospace);
        letter-spacing: .08em;
        text-transform: uppercase;
        flex-shrink: 0;
        box-shadow: 0 2px 6px rgba(0,0,0,0.25);
      }
      .gdg-announcement-dot {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        background: #34A853;
        box-shadow: 0 0 8px #34A853;
        animation: gdgPulseBeacon 2s infinite ease-in-out;
      }
      .gdg-announcement-text {
        font-weight: 600;
        color: #ffffff;
        letter-spacing: -0.01em;
        text-shadow: 0 1px 2px rgba(0,0,0,0.35);
      }
      .gdg-announcement-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4.5px 14px;
        border-radius: 999px;
        background: #ffffff;
        color: #0f172a !important;
        font: 700 12px/1 var(--f-body, system-ui);
        text-decoration: none;
        white-space: nowrap;
        box-shadow: 0 2px 10px rgba(0,0,0,0.22);
        transition: transform .18s cubic-bezier(0.16, 1, 0.3, 1), box-shadow .18s ease, background .15s;
      }
      .gdg-announcement-btn:hover {
        transform: translateY(-1px) scale(1.02);
        background: #f8fafc;
        box-shadow: 0 4px 16px rgba(0,0,0,0.35);
      }
      .gdg-announcement-close {
        background: rgba(255, 255, 255, 0.16);
        border: 1px solid rgba(255, 255, 255, 0.25);
        color: #ffffff;
        width: 22px;
        height: 22px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        margin-left: 4px;
        border-radius: 999px;
        font-size: 14px;
        line-height: 1;
        transition: background .15s ease, transform .15s ease;
        padding: 0;
      }
      .gdg-announcement-close:hover {
        background: rgba(255, 255, 255, 0.35);
        transform: scale(1.1);
      }
      @media (max-width: 640px) {
        .gdg-announcement-bar { padding: 8px 12px; }
        .gdg-announcement-wrap { gap: 8px; }
        .gdg-announcement-text { font-size: 12px; }
        .gdg-announcement-btn { padding: 4px 11px; font-size: 11.5px; }
      }
    `;
    document.head.appendChild(style);
  }

  function getAnnouncementElement() {
    let el = document.getElementById('gdg-announcement-bar');
    if (!el) {
      ensureAnnouncementStyles();
      el = document.createElement('aside');
      el.id = 'gdg-announcement-bar';
      el.className = 'gdg-announcement-bar';
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', 'Announcement');
      el.hidden = true;
      const header = document.getElementById('hd') || document.querySelector('header');
      if (header && header.parentNode) header.parentNode.insertBefore(el, header);
      else document.body.prepend(el);
    }
    return el;
  }

  let gdgUserScrolled = false;
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => {
    window.addEventListener(ev, () => { gdgUserInteracted(); }, { once: true, passive: true });
  });
  function gdgUserInteracted() { gdgUserScrolled = true; }

  function renderAnnouncementBar(cfg) {
    if (!cfg || !cfg.enabled) {
      const el = document.getElementById('gdg-announcement-bar');
      if (el) el.hidden = true;
      return;
    }
    // Content-aware dismissal signature: combines announcement_id with text preview
    // If text or ID changes in Mission Control, old dismissals are automatically invalidated!
    const aid = String(cfg.announcement_id || 1);
    const contentSignature = `${aid}_${String(cfg.text || '').slice(0, 20)}`;
    const dismissedSig = localStorage.getItem('gdg_announcement_dismissed_sig');
    if (dismissedSig === contentSignature) {
      const el = document.getElementById('gdg-announcement-bar');
      if (el) el.hidden = true;
      return;
    }
    const bar = getAnnouncementElement();
    const badgeText = String(cfg.badge || 'ANNOUNCEMENT').trim();
    const msgText = String(cfg.text || '').trim();
    const btnLabel = String(cfg.button_label || '').trim();
    const rawBtnUrl = String(cfg.button_url || '').trim();
    // Fallback: if admin left button_url empty but provided a label, link to the chapter page
    const defaultChapterUrl = 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/';
    const btnUrl = (rawBtnUrl && rawBtnUrl.startsWith('https://')) ? rawBtnUrl : (btnLabel ? defaultChapterUrl : '');
    const showBtn = !!(btnLabel && btnUrl);

    bar.innerHTML = `
      <div class="gdg-announcement-wrap">
        ${badgeText ? `<span class="gdg-announcement-badge"><span class="gdg-announcement-dot" aria-hidden="true"></span>${esc(badgeText)}</span>` : ''}
        <span class="gdg-announcement-text">${esc(msgText)}</span>
        ${showBtn ? `<a class="gdg-announcement-btn" href="${esc(btnUrl)}" target="_blank" rel="noopener noreferrer">${esc(btnLabel)}</a>` : ''}
        <button type="button" class="gdg-announcement-close" aria-label="Dismiss announcement">✕</button>
      </div>
    `;
    bar.hidden = false;
    if (!gdgUserScrolled && window.scrollY > 0 && window.scrollY < 140) {
      try { window.scrollTo(0, 0); } catch (_) {}
      requestAnimationFrame(() => {
        if (!gdgUserScrolled && window.scrollY > 0 && window.scrollY < 140) {
          try { window.scrollTo(0, 0); } catch (_) {}
        }
      });
    }
    const closeBtn = bar.querySelector('.gdg-announcement-close');
    if (closeBtn) {
      closeBtn.onclick = () => {
        localStorage.setItem('gdg_announcement_dismissed_sig', contentSignature);
        bar.hidden = true;
      };
    }
  }

  // Pre-render announcement immediately from sessionStorage to eliminate layout jump
  try {
    const cached = sessionStorage.getItem('gdg_announcement_cache');
    if (cached) renderAnnouncementBar(JSON.parse(cached));
  } catch {}

  function applyEventsPlaceholder(settings) {
    try {
      const raw = getSetting(settings, 'events_placeholder');
      if (!raw) return;
      const ph = typeof raw === 'string' ? JSON.parse(raw) : raw;
      const setOrHide = (sel, value) => {
        const el = document.querySelector(sel);
        if (!el) return;
        if (value) { el.textContent = value; el.style.display = ''; }
        else { el.style.display = 'none'; }
      };
      setOrHide('#ef-title', ph.heading);
      setOrHide('#ef-summary', ph.summary);
      setOrHide('#ef-side-title', ph.side_title);
      setOrHide('#ef-side-body', ph.side_body);
      const link = document.querySelector('#ef-actions a');
      if (link) {
        if (ph.button_label) link.textContent = ph.button_label;
        if (ph.button_url && /^https:\/\//.test(ph.button_url)) link.href = ph.button_url;
      }
    } catch (err) {
      console.warn('[GDG SRU] Events placeholder skipped:', err);
    }
  }

  function applyAnnouncementBar(settings) {
    try {
      const raw = getSetting(settings, 'announcement_bar') || siteDefaults().announcementBar;
      if (!raw) return;
      const cfg = typeof raw === 'string' ? JSON.parse(raw) : raw;
      sessionStorage.setItem('gdg_announcement_cache', JSON.stringify(cfg));
      renderAnnouncementBar(cfg);
    } catch (err) {
      console.warn('[GDG SRU] Announcement bar render skipped:', err);
    }
  }

  function applyHomepageText(settings) {
    renderHomeTracks(settings);
    const homeCopy = String(getSetting(settings, 'homepage_copy') || '').trim();
    const intro = String(getSetting(settings, 'community_intro') || '').trim();
    const heroTarget = $('.page-home .hero-reference-lead') || $('.page-home .home-hero .lead') || $('.page-home .home-hero-bottom .lead');
    const aboutTarget = $('.page-home .home-about-merged .editorial-collections-head > p');
    if (homeCopy && heroTarget) heroTarget.textContent = homeCopy;
    if (intro && aboutTarget) aboutTarget.textContent = intro;
  }
  function applyBrandLogo(settings) {
    const url = safeUrl(getSetting(settings, 'brand_logo_url'));
    if (!url) return;
    ['#lgs', '.brand-dots', '.menu-mark', '.v18-dots'].forEach(selector => {
      $$(selector).forEach(el => {
        if (el.querySelector('img[data-gdg-brand-logo]')) return;
        const img = document.createElement('img'); img.src = url; img.alt = 'GDG SRU'; img.width = 44; img.height = 44; img.decoding = 'async'; img.dataset.gdgBrandLogo = '1';
        img.style.cssText = 'width:100%;height:100%;max-width:44px;max-height:44px;object-fit:contain;display:block';
        el.replaceChildren(img);
      });
    });
  }

  // The events page "next session" card is built by menu.js with placeholder values.
  // Fill them from the pinned event so admin edits show up on the card itself.
  window.__gdgFillFeature = function () {
    const f = document.querySelector('.event-feature'); const e = window.__GDG_PINNED_EVENT;
    if (!f || !e) return;
    const cells = f.querySelectorAll('.ef-fields > div');
    if (cells.length < 4) return;
    const tz = e.timezone || 'Asia/Kolkata';
    let when = '';
    try { when = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: tz }).format(new Date(e.start_at)); } catch { when = new Date(e.start_at).toLocaleString(); }
    const set = (i, label, value) => { const small = cells[i].querySelector('small'), b = cells[i].querySelector('b'); if (small && small.lastChild && small.lastChild.nodeType === 3) small.lastChild.nodeValue = label; if (b) b.textContent = value; };
    set(0, 'Date & time', when);
    set(1, 'Venue', e.venue || (e.online_url ? 'Online session' : 'To be announced'));
    set(2, 'Speaker', e.speaker || 'To be announced');
    set(3, 'Registration', e.registration_url ? 'Open — register below' : 'Details on event page');
    const side = f.querySelector('.event-feature-side');
    if (side) { const b = side.querySelector('b'), p = side.querySelector('p'); if (b) b.textContent = e.title; if (p) p.textContent = e.summary || 'Open the event page for full details.'; }
  };
  let nextSessionRequest = 0;
  function updateNextSession(client) {
    const stripEl = document.querySelector('.page-home .info.info-coming-soon') || document.querySelector('.info.info-coming-soon');
    const titleEl = $('#next-event-label'), updateEl = $('#event-venue-label'), countdownCell = $('#countdown-cell'), countdown = $('#cd');
    if (!stripEl || !client) return;
    if (!titleEl && !stripEl.dataset.nsReady) return;
    const requestId = ++nextSessionRequest;
    if (window.__gdgNextSessionTimer) clearInterval(window.__gdgNextSessionTimer);
    window.__gdgNextSessionTimer = null;

    const renderBar = (html, ready) => {
      if (requestId !== nextSessionRequest) return;
      stripEl.dataset.nsReady = ready ? '1' : '';
      stripEl.innerHTML = html;
    };

    const neutral = () => {
      renderBar(`
        <div class="ns-main">
          <div class="ns-eyebrow"><i class="ns-dot is-idle" aria-hidden="true"></i><span>Next session</span></div>
          <b class="ns-title" id="next-event-label">Coming soon</b>
          <div class="ns-meta" id="event-venue-label">Follow Discord or check the calendar for upcoming workshops.</div>
        </div>
        <div class="ns-actions">
          <a class="ns-btn" href="/events/">Browse events →</a>
        </div>`, true);
    };

    const nowIso = new Date().toISOString();
    const selCols = 'id,title,slug,category,start_at,end_at,timezone,venue,event_mode,speaker,online_url,registration_url,registration_enabled,pinned_next_session';
    client.from('public_event_list')
      .select(selCols)
      .eq('pinned_next_session', true)
      .limit(1)
      .maybeSingle()
      .then(async ({ data }) => {
        let ev = data;
        const now = Date.now();
        if (!ev || (ev.end_at && new Date(ev.end_at).getTime() < now) || (!ev.end_at && new Date(ev.start_at).getTime() < now)) {
          const up = await client.from('public_event_list')
            .select(selCols)
            .gt('start_at', nowIso)
            .order('start_at', { ascending: true })
            .limit(1)
            .maybeSingle();
          ev = up.data;
        }

        if (requestId !== nextSessionRequest) return;
        if (!ev || !ev.start_at) { neutral(); return; }

        const startMs = new Date(ev.start_at).getTime();
        const endMs = ev.end_at ? new Date(ev.end_at).getTime() : startMs;
        if (endMs < now) { neutral(); return; }

        const timezone = ev.timezone || 'Asia/Kolkata';
        const isLiveNow = startMs <= now && endMs >= now;
        const targetMs = isLiveNow ? endMs : startMs;

        const dateText = (() => {
          try {
            return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(startMs));
          } catch {
            return new Date(startMs).toLocaleString();
          }
        })();
        const stubParts = (() => {
          try {
            const d = new Date(startMs);
            return {
              mon: new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: timezone }).format(d).toUpperCase(),
              day: new Intl.DateTimeFormat('en-IN', { day: '2-digit', timeZone: timezone }).format(d),
              wk: new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: timezone }).format(d).toUpperCase(),
              time: new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(d)
            };
          } catch {
            return { mon: 'TBA', day: '--', wk: 'SOON', time: dateText };
          }
        })();

        const formatText = ev.venue
          ? ev.venue
          : (ev.online_url ? 'Online session' : (ev.event_mode === 'virtual' ? 'Online' : ev.event_mode === 'hybrid' ? 'Hybrid · SR University' : 'In-Person · Venue TBA'));
        const cat = String(ev.category || 'Session').trim();
        const catLower = cat.toLowerCase();
        const accent = /open\s*source|android|community/.test(catLower) ? 'g'
          : /ai|ml|gemini|data/.test(catLower) ? 'r'
          : /web|mobile|flutter|design/.test(catLower) ? 'y'
          : 'b';
        stripEl.dataset.nsAccent = isLiveNow ? 'r' : accent;

        const eyebrow = isLiveNow ? `Live now · ${cat}` : `Up next · ${cat}`;
        const evHref = ev.slug ? `/event.html?slug=${encodeURIComponent(ev.slug)}` : (safeUrl(ev.registration_url) || '/events/');

        const regHref = (!isLiveNow && ev.registration_enabled !== false && ev.slug)
          ? `/events/register/?slug=${encodeURIComponent(ev.slug)}`
          : '';

        renderBar(`
          <div class="ns-stub" aria-hidden="true">
            <span class="ns-stub-mon">${esc(stubParts.mon)}</span>
            <strong class="ns-stub-day">${esc(stubParts.day)}</strong>
            <span class="ns-stub-wk">${esc(stubParts.wk)}</span>
          </div>
          <div class="ns-body">
            <div class="ns-main">
              <div class="ns-eyebrow"><i class="ns-dot${isLiveNow ? ' is-live' : ''}" aria-hidden="true"></i><span>${esc(eyebrow)}</span></div>
              <b class="ns-title" id="next-event-label">${esc(ev.title)}</b>
              <div class="ns-meta" id="event-venue-label">
                <span>${esc(stubParts.time)} IST</span>
                <span class="ns-sep" aria-hidden="true">·</span>
                <span>${esc(formatText)}</span>
              </div>
            </div>
            <div class="ns-timer" id="countdown-cell" aria-label="${isLiveNow ? 'Ends in' : 'Countdown to start'}">
              <div class="ns-units" id="cd" aria-live="off"></div>
            </div>
            <div class="ns-actions">
              ${regHref
                ? `<a class="ns-btn" href="${esc(regHref)}">Register →</a><a class="ns-link" href="${esc(evHref)}">Details</a>`
                : `<a class="ns-btn" href="${esc(evHref)}">${isLiveNow ? 'Join now →' : 'View event →'}</a>`}
            </div>
          </div>`, true);

        const cdEl = stripEl.querySelector('#cd');
        const tick = () => {
          if (requestId !== nextSessionRequest || !cdEl) return;
          const diff = Math.max(0, targetMs - Date.now());
          if (diff <= 0) {
            if (window.__gdgNextSessionTimer) clearInterval(window.__gdgNextSessionTimer);
            window.__gdgNextSessionTimer = null;
            updateNextSession(client);
            return;
          }
          const days = Math.floor(diff / 86400000);
          const hours = Math.floor(diff / 3600000) % 24;
          const minutes = Math.floor(diff / 60000) % 60;
          const seconds = Math.floor(diff / 1000) % 60;
          const pad = (n) => String(n).padStart(2, '0');
          const units = days > 0
            ? [[pad(days), days === 1 ? 'Day' : 'Days'], [pad(hours), 'Hrs'], [pad(minutes), 'Min']]
            : [[pad(hours), 'Hrs'], [pad(minutes), 'Min'], [pad(seconds), 'Sec']];
          cdEl.innerHTML = units.map(([val, lbl]) =>
            `<span class="ns-unit"><strong>${val}</strong><small>${lbl}</small></span>`
          ).join('<span class="ns-colon" aria-hidden="true">:</span>');
        };

        tick();
        window.__gdgNextSessionTimer = setInterval(() => { if (!document.hidden) tick(); }, 1000);
      })
      .catch((error) => {
        console.warn('[GDG SRU] Next Session request failed.', error);
        neutral();
      });
  }
  function renderLeaderboard(client) {
    if (!client) return;
    fetchLeaderboard(client).then(([mainResult, periodResult, sponsoredResult]) => {
      if (window.__GDG_SET_LEADERBOARD_DATA) {
        window.__GDG_SET_LEADERBOARD_DATA({
          main: mainResult.data || [],
          periods: periodResult.data || [],
          sponsored: sponsoredResult.data || []
        });
      }
    }).catch(error => {
      console.warn('[GDG SRU] Leaderboard query failed.', error);
    });
  }
  function isHomeRoute() { return isMultiPage() ? document.body.dataset.route === 'home' : (!location.hash || location.hash === '#home' || location.hash === '#about'); }
  async function updateHomeBlogs(client) {
    const homeGrid = $('.blog-home-grid');
    if (!homeGrid) return;
    const email = currentContactEmail || 'gdg@sru.edu.in';
    const renderEmpty = () => {
      homeGrid.classList.add('g16-row');
      homeGrid.innerHTML = `<div class="blog-latest-empty"><b>The first stories are on their way.</b><p>Have a build log, a tutorial or a lesson worth sharing? Pitch it to the team and it could be the first one featured here.</p><a class="btn" href="mailto:${esc(email)}?subject=GDG%20SRU%20blog%20idea">Pitch a story ↗</a></div>`;
    };
    if (!window.GDG16) {
      renderEmpty();
      return;
    }
    try {
      // Sync Home page topic cards with /blog/ Blog Series + Mission Control home_blog_series selection
      const [seriesRes, blogsRes, hsRes] = await Promise.all([
        fetchBlogSeries(client),
        fetchBlogs(client),
        client ? client.from('public_site_settings').select('value').eq('key', 'home_blog_series').maybeSingle().then(r => r, () => ({ data: null })) : Promise.resolve({ data: null })
      ]);
      const seriesList = (seriesRes && !seriesRes.error && Array.isArray(seriesRes.data))
        ? seriesRes.data
        : DEFAULT_BLOG_SERIES;
      const allBlogs = (blogsRes && !blogsRes.error && Array.isArray(blogsRes.data))
        ? blogsRes.data.filter(b => b && (b.body_md || b.slug || b.id || safeUrl(b.external_url)))
        : [];

      let homeIds = hsRes?.data?.value;
      if (typeof homeIds === 'string') { try { homeIds = JSON.parse(homeIds); } catch { homeIds = []; } }
      homeIds = Array.isArray(homeIds) ? homeIds.map(String).filter(Boolean) : [];

      if (seriesList.length) {
        const countBySeries = new Map();
        seriesList.forEach(s => countBySeries.set(s.id, 0));
        allBlogs.forEach(b => {
          if (b.series_id && countBySeries.has(b.series_id)) {
            countBySeries.set(b.series_id, countBySeries.get(b.series_id) + 1);
            return;
          }
          const matched = seriesList.find(s =>
            s.slug === b.series_id ||
            (s.title && b.category && s.title.toLowerCase() === b.category.toLowerCase())
          );
          if (matched) countBySeries.set(matched.id, countBySeries.get(matched.id) + 1);
        });

        let picked = [];
        if (homeIds.length) {
          picked = homeIds
            .map(idOrSlug => seriesList.find(s => s.id === idOrSlug || s.slug === idOrSlug))
            .filter(Boolean);
        }
        if (!picked.length) picked = seriesList.slice(0, 3);

        homeGrid.classList.add('g16-row', 'bs-spot-grid');
        homeGrid.innerHTML = picked
          .map((s, i) => renderSeriesCard(s, i, countBySeries.get(s.id) || 0))
          .join('');
        $$('.g16-bp, .bs-spot', homeGrid).forEach(card => card.classList.add('in'));
        return;
      }

      if (allBlogs.length) {
        homeGrid.classList.add('g16-row');
        homeGrid.innerHTML = allBlogs.slice(0, 3).map((b, i) => renderChildBlogCard(b, i)).join('');
        $$('.g16-bp', homeGrid).forEach(card => card.classList.add('in'));
        return;
      }
      renderEmpty();
    } catch {
      renderEmpty();
    }
  }
  let _gdkTick = 0;
  let _gdkTargetMs = 0;
  function initGdkDeck(deck) {
    if (!deck || deck.dataset.gdkReady === '1') return;
    deck.dataset.gdkReady = '1';
    const tabs = $$('.gdk-tab', deck);
    const panels = $$('.gdk-panel', deck);
    const activate = (key) => {
      tabs.forEach((t) => {
        const on = t.dataset.gdkTab === key;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });
      panels.forEach((p) => {
        const on = p.dataset.gdkPanel === key;
        p.classList.toggle('is-active', on);
        p.hidden = !on;
      });
    };
    tabs.forEach((t, idx) => {
      t.addEventListener('click', () => activate(t.dataset.gdkTab));
      t.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const next = tabs[(idx + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
        next.focus();
        activate(next.dataset.gdkTab);
      });
    });

    const pad = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');
    const tick = () => {
      const clockEl = $('#gdk-clock');
      if (!clockEl) { if (_gdkTick) { clearInterval(_gdkTick); _gdkTick = 0; } return; }
      try {
        clockEl.textContent = 'IST ' + new Intl.DateTimeFormat('en-GB', {
          hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Kolkata'
        }).format(new Date());
      } catch (_) {}
      if (_gdkTargetMs > 0) {
        const diff = Math.max(0, _gdkTargetMs - Date.now());
        const d = diff / 86400000;
        const h = (diff % 86400000) / 3600000;
        const m = (diff % 3600000) / 60000;
        const s = (diff % 60000) / 1000;
        const set = (id, v) => { const el = $(id); if (el) el.textContent = pad(v); };
        set('#gdk-cd-d', d); set('#gdk-cd-h', h); set('#gdk-cd-m', m); set('#gdk-cd-s', s);
      }
    };
    tick();
    if (_gdkTick) clearInterval(_gdkTick);
    _gdkTick = window.setInterval(tick, 1000);
  }

  async function updateHomeBento(client) {
    const deck = $('#playground.gdk-deck');
    if (!deck) return;
    initGdkDeck(deck);
    if (!client) return;
    const safeImg = (v) => {
      const s = String(v || '').trim();
      if (!s) return '';
      if (/^\/(?!\/)/.test(s)) return s;
      return safeUrl(s);
    };
    const [evRes, tmRes, rsRes, blRes] = await Promise.allSettled([
      fetchEvents(client),
      fetchCached('bento-team', () => client.from('public_team_list').select('name,role,photo_url,sort_order').order('sort_order').limit(24)),
      fetchResources(client),
      fetchCached('bento-blogs', () => client.from('public_blog_list').select('title,author,slug,external_url,reading_time_min,published_at').order('published_at', { ascending: false }).limit(4))
    ]);

    // 01 NEXT UP / LATEST RECAP
    const evRows = (evRes.status === 'fulfilled' && Array.isArray(evRes.value?.data)) ? evRes.value.data : [];
    if (evRows.length) {
      const now = Date.now();
      const upcoming = evRows.filter((e) => e.start_at && new Date(e.start_at).getTime() >= now - 3600000)
        .sort((a, b) => new Date(a.start_at) - new Date(b.start_at));
      const past = [...evRows].sort((a, b) => new Date(b.start_at || 0) - new Date(a.start_at || 0));
      const ev = upcoming[0] || past[0];
      if (ev) {
        const isNext = !!upcoming[0];
        const badgeEl = $('#gdk-ev-badge');
        if (badgeEl) {
          badgeEl.textContent = isNext ? 'UPCOMING SESSION' : 'LATEST RECAP';
          badgeEl.classList.toggle('is-b', isNext);
          badgeEl.classList.toggle('is-g', !isNext);
        }
        const dateStr = ev.start_at ? (() => {
          const d = new Date(ev.start_at);
          return Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(d);
        })() : '';
        const modeStr = ev.event_mode === 'virtual' ? 'Online' : ev.event_mode === 'hybrid' ? 'Hybrid' : 'In person';
        const metaEl = $('#gdk-ev-meta');
        if (metaEl) metaEl.textContent = [dateStr, modeStr, ev.venue || 'SR University'].filter(Boolean).join(' · ');
        const titleEl = $('#gdk-ev-title');
        if (titleEl) titleEl.textContent = ev.title || 'Chapter Session';
        const descEl = $('#gdk-ev-desc');
        if (descEl) {
          const rawDesc = ev.recap_summary || ev.description || (isNext ? 'Reserve your seat, scan your QR pass at the door, and earn verified chapter credentials.' : 'Read the recap, slides, and takeaways from this session.');
          descEl.textContent = String(rawDesc).replace(/\s+/g, ' ').trim().slice(0, 150);
        }
        const ctaEl = $('#gdk-ev-cta');
        if (ctaEl) {
          ctaEl.href = ev.slug ? `/event.html?slug=${encodeURIComponent(ev.slug)}` : '/events/';
          ctaEl.innerHTML = isNext ? 'Reserve Seat <span>&rarr;</span>' : 'View Recap <span>&rarr;</span>';
        }
        const cdWrap = $('#gdk-cd');
        if (isNext && ev.start_at) {
          _gdkTargetMs = new Date(ev.start_at).getTime();
          if (cdWrap) cdWrap.hidden = false;
        } else {
          _gdkTargetMs = 0;
          if (cdWrap) cdWrap.hidden = true;
        }
      }
    }

    // 02 TEAM [N] + interactive inspector
    const teamRows = (tmRes.status === 'fulfilled' && Array.isArray(tmRes.value?.data)) ? tmRes.value.data : [];
    const teamCount = $('#gdk-c-team');
    if (teamCount && teamRows.length) teamCount.textContent = String(teamRows.length);
    const rosterEl = $('#gdk-roster');
    const inspTxt = $('#gdk-inspector-txt');
    if (rosterEl && teamRows.length) {
      const shown = teamRows.slice(0, 8);
      rosterEl.innerHTML = shown.map((m, i) => {
        const src = safeImg(m.photo_url);
        const first = String(m.name || 'Member').trim().split(/\s+/)[0];
        const ini = String(m.name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
        return `<button type="button" class="gdk-person${i === 0 ? ' is-selected' : ''}" data-gdk-name="${esc(m.name || '')}" data-gdk-role="${esc(m.role || 'Organizer')}">${src ? `<img src="${esc(src)}" alt="${esc(m.name || '')}" loading="lazy" decoding="async">` : `<span class="gdk-person-ini" aria-hidden="true">${esc(ini)}</span>`}<span>${esc(first)}</span></button>`;
      }).join('');
      const inspect = (btn) => {
        $$('.gdk-person', rosterEl).forEach((b) => b.classList.toggle('is-selected', b === btn));
        if (inspTxt) inspTxt.textContent = `${btn.dataset.gdkName} — ${btn.dataset.gdkRole}`;
      };
      $$('.gdk-person', rosterEl).forEach((btn) => {
        btn.addEventListener('pointerenter', () => inspect(btn));
        btn.addEventListener('focus', () => inspect(btn));
        btn.addEventListener('click', () => inspect(btn));
      });
      const firstBtn = rosterEl.querySelector('.gdk-person');
      if (firstBtn && inspTxt) inspTxt.textContent = `${firstBtn.dataset.gdkName} — ${firstBtn.dataset.gdkRole}`;
    }

    // 03 PERKS [N]
    const rsRows = (rsRes.status === 'fulfilled' && Array.isArray(rsRes.value?.data)) ? rsRes.value.data : [];
    const perksCount = $('#gdk-c-perks');
    if (perksCount && rsRows.length) perksCount.textContent = String(rsRows.length);
    const perksList = $('#gdk-perks-list');
    if (perksList) {
      perksList.innerHTML = rsRows.length
        ? rsRows.slice(0, 4).map((r) => {
            const href = safeUrl(r.destination_url) || '/resources/';
            const ext = /^https?:/i.test(href);
            return `<li><a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}><div><strong>${esc(r.title || 'Developer Resource')}</strong><small>${esc(String(r.description || '').slice(0, 82))}</small></div><span class="gdk-list-go">${ext ? 'open ↗' : 'view →'}</span></a></li>`;
          }).join('')
        : '<li class="gdk-muted">No resources published yet.</li>';
    }

    // 04 STORIES [N]
    const blRows = (blRes.status === 'fulfilled' && Array.isArray(blRes.value?.data)) ? blRes.value.data : [];
    const storiesCount = $('#gdk-c-stories');
    if (storiesCount && blRows.length) storiesCount.textContent = String(blRows.length);
    const storiesList = $('#gdk-stories-list');
    if (storiesList) {
      storiesList.innerHTML = blRows.length
        ? blRows.slice(0, 4).map((b) => {
            const href = b.slug ? `/post.html?slug=${encodeURIComponent(b.slug)}` : (safeUrl(b.external_url) || '/blog/');
            const ext = /^https?:/i.test(href);
            const meta = [b.author || 'GDG SRU', b.reading_time_min ? `${b.reading_time_min} min read` : ''].filter(Boolean).join(' · ');
            return `<li><a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener noreferrer"' : ''}><div><strong>${esc(b.title || 'Story')}</strong><small>${esc(meta)}</small></div><span class="gdk-list-go">read →</span></a></li>`;
          }).join('')
        : '<li class="gdk-muted">No stories published yet.</li>';
    }
  }
  function updateHome(client) {
    rewriteNavigation();
    if ((isMultiPage() ? currentRouteKey() === 'leaderboard' : location.hash === '#leaderboard')) { renderLeaderboard(client); return; }
    if (isHomeRoute()) {
      updateNextSession(client);
      updateHomeBlogs(client);
      updateHomeBento(client);
    }
  }
  function installHomepageRefresh(client) {
    if (window.__GDG_HOME_REFRESH_INSTALLED__) return;
    window.__GDG_HOME_REFRESH_INSTALLED__ = true;
    const refreshNextSession = () => {
      if (!document.hidden && isHomeRoute()) {
        updateNextSession(client);
        updateHomeBlogs(client);
        updateHomeBento(client);
      }
    };
    // The homepage may already be open when an admin publishes an event in another tab.
    // Refresh on return to the tab and periodically, without re-rendering the whole homepage.
    window.addEventListener('focus', refreshNextSession);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshNextSession(); });
    window.__GDG_HOME_REFRESH_TIMER__ = window.setInterval(refreshNextSession, 60000);
  }
  const pageDecorated = new WeakSet();
  let currentContactEmail = '';
  let currentSecondaryContactEmail = '';
  let currentSettings = {};
  let currentClient = null;
  const colourFor = i => ['b','r','y','g'][i % 4];
  const whenText = (value, timezone='Asia/Kolkata') => {
    if (!value) return 'Date to be announced';
    try { return new Intl.DateTimeFormat('en-IN', { dateStyle:'medium', timeStyle:'short', timeZone:timezone }).format(new Date(value)); }
    catch { return new Date(value).toLocaleString(); }
  };
  function eventCard(e, i) {
    return window.GDG16 ? GDG16.ticket(e, i) : '';
  }

  function makeGoogleCalendarUrl(e) {
    if (!e || !e.start_at) return '';
    try {
      const start = new Date(e.start_at);
      const end = e.end_at ? new Date(e.end_at) : new Date(start.getTime() + 2 * 3600000);
      const formatUtc = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
      const dates = `${formatUtc(start)}/${formatUtc(end)}`;
      const title = encodeURIComponent(e.title || 'GDG SRU Event');
      const details = encodeURIComponent((e.summary || e.description || '') + '\n\nOfficial RSVP: ' + (e.rsvp_url || e.registration_url || 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/'));
      const location = encodeURIComponent(e.venue || e.join_link || (e.event_mode === 'virtual' ? 'Online Session' : 'SR University, Warangal'));
      return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=${location}`;
    } catch { return ''; }
  }

  async function decorateEvents(client, root) {
    const routeSlug = window.__GDG_EVENT_SLUG || '';
    let regCounts = {};
    const renderEventDetail = (event) => {
      const intro = $('.page-intro', root);
      const eyebrow = intro && $('.eyebrow', intro);
      const heading = intro && $('h1', intro);
      const lead = intro && [...intro.querySelectorAll('p')].find(p => !p.classList.contains('eyebrow'));
      const detail = document.createElement('section'); detail.className = 'card pp runtime-event-detail';
      detail.style.cssText = 'max-width:960px;margin:20px 0 54px';
      if (!event) {
        if (eyebrow) eyebrow.textContent = 'EVENT DETAILS';
        if (heading) heading.textContent = window.__GDG_INVALID_EVENT_ROUTE ? 'Event Not Found' : 'Upcoming Session';
        if (lead) lead.textContent = window.__GDG_INVALID_EVENT_ROUTE ? 'This event link could not be found or has moved.' : 'Registration and session schedule details will be announced shortly.';
        detail.innerHTML = `<p class="cap">GDG SRU · EVENTS</p><h2>Explore Chapter Activities</h2><p>Visit the full chapter calendar to discover tech bootcamps, speaker sessions, and workshops at SR University.</p><a class="btn" href="/events/">Browse All Events ↗</a>`;
      } else {
        document.title = `${event.title} · GDG SRU`;
        const category = esc(event.category || 'Community event');
        const tz = event.timezone || 'Asia/Kolkata';
        const date = whenText(event.start_at, tz);
        const now = Date.now();
        const startTs = event.start_at ? new Date(event.start_at).getTime() : NaN;
        const endTs = event.end_at ? new Date(event.end_at).getTime() : startTs;
        const past = !isNaN(endTs) && endTs < now;
        const isLiveNow = !isNaN(startTs) && !isNaN(endTs) && startTs <= now && endTs >= now;

        const speakerName = event.speakers || event.speaker || '';
        const modeName = event.event_mode === 'virtual' ? 'Online Session' : (event.event_mode === 'hybrid' ? 'Hybrid Session' : 'In-Person (Campus)');
        const venueText = event.venue || (event.join_link || event.online_url ? 'Online' : modeName);
        const rsvpTarget = safeUrl(event.rsvp_url || event.registration_url) || 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/';
        const isFallback = !event.rsvp_url && !event.registration_url;
        const regEnabled = event.registration_enabled !== false;
        const regPageHref = `/events/register/?slug=${encodeURIComponent(event.slug)}`;
        const calUrl = event.calendar_enabled !== false ? makeGoogleCalendarUrl(event) : '';
        const banner = safeUrl(event.banner_url || event.image_url);

        if (eyebrow) eyebrow.textContent = `${String(event.category || 'COMMUNITY EVENT').toUpperCase()} · EVENT DETAILS`;
        if (heading) heading.textContent = event.title;
        if (lead) lead.textContent = `${date} · ${venueText}`;

        const tierLabel = event.event_tier === 'flagship' ? '★ Flagship Event' : (event.event_tier === 'program' ? '◷ Month-long Cohort' : 'Technical Session');
        const liveBadge = isLiveNow ? '<span class="status s-published" style="background:#ea4335;color:#fff;display:inline-flex;align-items:center;gap:6px"><span style="width:7px;height:7px;border-radius:50%;background:#fff;display:inline-block"></span> LIVE NOW</span>' : (past ? '<span class="status s-archived">Completed</span>' : '<span class="status s-published">Upcoming</span>');

        let actionsHtml = '';
        let outcomeHtml = '';
        if (past) {
          if (event.certificates_ready) {
            actionsHtml += '<a class="btn" href="/certificates/" style="background:#34a853;color:#fff">Claim Certificate ↗</a>';
          }
          if (event.slides_url && safeUrl(event.slides_url)) {
            actionsHtml += `<a class="btn o" href="${esc(safeUrl(event.slides_url))}" target="_blank" rel="noopener noreferrer">Slides &amp; Deck ↗</a>`;
          }
          if (event.recording_url && safeUrl(event.recording_url)) {
            actionsHtml += `<a class="btn o" href="${esc(safeUrl(event.recording_url))}" target="_blank" rel="noopener noreferrer">Watch Recording ↗</a>`;
          }
          if (event.repo_url && safeUrl(event.repo_url)) {
            actionsHtml += `<a class="btn o" href="${esc(safeUrl(event.repo_url))}" target="_blank" rel="noopener noreferrer">Code &amp; Repo ↗</a>`;
          }
          if (event.resource_url && safeUrl(event.resource_url) && event.resource_url !== event.slides_url && event.resource_url !== event.repo_url) {
            actionsHtml += `<a class="btn o" href="${esc(safeUrl(event.resource_url))}" target="_blank" rel="noopener noreferrer">Session Resources ↗</a>`;
          }
          const recCount = Number(regCounts[event.id] || 0);
          const attendeeStat = Number(event.attendee_count) > 0 ? Number(event.attendee_count) : (recCount > 0 ? recCount : null);
          const takeaways = Array.isArray(event.takeaways) ? event.takeaways.filter(Boolean) : [];
          const gallery = Array.isArray(event.gallery_urls) ? event.gallery_urls.map(safeUrl).filter(Boolean) : [];
          outcomeHtml = `<section class="ev-outcome-card" id="ev-outcome-section" aria-label="Event outcome and recap">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <span class="ev-outcome-banner">✓ Event Completed · Outcome Archive</span>
              <a href="/projects/" class="btn o sm" style="margin:0">Browse Project Showcase →</a>
            </div>
            ${event.recap_summary ? `<p style="margin:0;font-size:15.5px;line-height:1.65;color:var(--ink)">${esc(event.recap_summary)}</p>` : `<p class="muted" style="margin:0;font-size:14.5px;line-height:1.55">This session has concluded. Slides, recordings, certificates, and student projects from this event are archived here permanently.</p>`}
            ${attendeeStat ? `<div class="ev-outcome-stats"><div class="ev-outcome-stat"><small>Attendees / Registered</small><b>${attendeeStat}</b></div><div class="ev-outcome-stat"><small>Format</small><b style="font-size:17px">${esc(modeName)}</b></div>${event.certificates_ready ? `<div class="ev-outcome-stat"><small>Certificates</small><b style="font-size:17px;color:#137333">Available</b></div>` : ''}</div>` : ''}
            ${takeaways.length ? `<div><h3>Key Takeaways</h3><ul class="ev-takeaways" style="margin-top:10px">${takeaways.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}
            ${gallery.length ? `<div><h3>Event Moments</h3><div class="ev-gallery-grid" style="margin-top:10px">${gallery.map((u, idx) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><img src="${esc(u)}" alt="${esc(event.title)} photo ${idx + 1}" loading="lazy"></a>`).join('')}</div></div>` : ''}
            <div id="ev-linked-projects"></div>
          </section>`;
        } else {
          if (regEnabled) {
            actionsHtml += `<a class="btn" href="#gdg-inline-register">${isLiveNow ? 'Register / Check-in ↓' : 'Register Now ↓'}</a>`;
            actionsHtml += `<a class="btn o" href="${esc(regPageHref)}">Registration Page →</a>`;
            if (isLiveNow && (event.join_link || event.online_url)) {
              actionsHtml += `<a class="btn o" href="${esc(safeUrl(event.join_link || event.online_url))}" target="_blank" rel="noopener noreferrer">Join Live Session ↗</a>`;
            }
          } else {
            actionsHtml += `<a class="btn" href="${esc(rsvpTarget)}" target="_blank" rel="noopener noreferrer">${isLiveNow ? 'Join Live Session ↗' : (isFallback ? 'Chapter RSVP ↗' : 'RSVP on GDG Portal ↗')}</a>`;
          }
          if (calUrl) actionsHtml += `<a class="btn o" href="${esc(calUrl)}" target="_blank" rel="noopener noreferrer">+ Add to Google Calendar</a>`;
          if (event.start_at) actionsHtml += `<button type="button" class="btn o" data-ics-single="${esc(event.slug || '')}">Download .ics</button>`;
          if (event.discord_channel_url) actionsHtml += `<a class="btn o" href="${esc(safeUrl(event.discord_channel_url))}" target="_blank" rel="noopener noreferrer">Discord Channel ↗</a>`;
          if (event.syllabus_url) actionsHtml += `<a class="btn o" href="${esc(safeUrl(event.syllabus_url))}" target="_blank" rel="noopener noreferrer">View Syllabus ↗</a>`;
        }

        let milestonesHtml = '';
        if (Array.isArray(event.program_milestones) && event.program_milestones.length) {
          milestonesHtml = `<div style="margin:24px 0;padding:18px;border:1px solid var(--ln);border-radius:14px;background:var(--cd)">
            <h4 style="margin:0 0 12px;font:700 13px/1 var(--f-mono,monospace);letter-spacing:.08em;text-transform:uppercase;color:var(--mut)">Weekly Program Milestones</h4>
            <ol style="margin:0;padding-left:20px;display:flex;flex-direction:column;gap:8px">
              ${event.program_milestones.map((m, idx) => `<li><b>Week ${esc(m.week || idx + 1)}:</b> <span>${esc(m.title || m)}</span></li>`).join('')}
            </ol>
          </div>`;
        }

        detail.innerHTML = `
          ${banner ? `<img src="${esc(banner)}" alt="${esc(event.title)}" loading="lazy" style="display:block;width:100%;max-height:420px;object-fit:cover;border-radius:18px;margin:0 0 24px">` : ''}
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:14px">
            <span class="cap" style="color:var(--b)">${esc(tierLabel)}</span>
            <span class="event-meta-divider">/</span>
            <span class="cap">${esc(modeName.toUpperCase())}</span>
            ${liveBadge}
          </div>
          <h2 style="font-size:clamp(28px,4vw,44px);margin:0 0 16px;letter-spacing:-.04em">${esc(event.title)}</h2>
          <div class="ef-fields" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;padding:16px 0;margin:16px 0 24px;border-top:1px solid var(--ln);border-bottom:1px solid var(--ln)">
            <div><small style="display:block;color:var(--mut);font-size:12px">Date &amp; time (IST)</small><b>${esc(date)}</b></div>
            <div><small style="display:block;color:var(--mut);font-size:12px">Venue / Mode</small><b>${esc(venueText)}</b></div>
            ${speakerName ? `<div><small style="display:block;color:var(--mut);font-size:12px">Speaker</small><b>${esc(speakerName)}</b></div>` : ''}
            <div><small style="display:block;color:var(--mut);font-size:12px">Platform</small><b>${esc(regEnabled ? 'GDG SRU Direct Pass' : 'Official Google Community')}</b></div>
          </div>
          ${event.description ? `<div class="prose" style="font-size:16px;line-height:1.65;margin-bottom:24px">${esc(event.description).replace(/\n/g, '<br>')}</div>` : `<p style="font-size:16px;line-height:1.6;margin-bottom:24px">${esc(event.summary || 'Details for this session will be announced shortly.')}</p>`}
          ${outcomeHtml}
          ${milestonesHtml}
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:28px 0 16px">
            ${actionsHtml}
          </div>
          <div id="gdg-inline-register" style="margin-top:24px"></div>
          <div style="margin-top:24px;padding-top:16px;border-top:1px solid var(--ln)">
            <a class="btn o" href="/events/">← Back to All Events</a>
          </div>
        `;
        const singleIcsBtn = $('[data-ics-single]', detail);
        if (singleIcsBtn) singleIcsBtn.addEventListener('click', () => downloadEventsIcs([event], `${event.slug || 'gdg-sru-event'}.ics`));
        if (past && client) {
          fetchProjects(client).then((pr) => {
            const linked = (pr?.data || []).filter((p) => p.event_id === event.id || (event.slug && p.event_slug === event.slug));
            const slot = $('#ev-linked-projects', detail);
            if (!slot || !linked.length) return;
            const useSpot = !!(window.GDG16 && typeof window.GDG16.perk === 'function');
            slot.innerHTML = `<h3 style="margin:6px 0 12px">Projects Built at This Event</h3><div class="${useSpot ? 'g16-row g16-perks' : 'ev-proj-grid'}">${linked.map((p, i) => {
              const stack = Array.isArray(p.tech_stack) ? p.tech_stack : [];
              const demo = safeUrl(p.demo_url), repo = safeUrl(p.repo_url), cover = safeUrl(p.cover_url);
              if (useSpot) {
                const steps = [];
                if (p.team_names) steps.push(`Built by: ${p.team_names}`);
                if (stack.length) steps.push(`Stack: ${stack.slice(0, 6).join(', ')}`);
                if (repo && demo) steps.push(`Source code: ${repo}`);
                if (!steps.length) steps.push('Built during this GDG on Campus SR University session.');
                return `<div class="res-card-wrap">${window.GDG16.perk({
                  kind: p.team_names ? `By ${p.team_names}` : 'Event build',
                  title: p.title,
                  text: p.summary || 'Project built during this event.',
                  tags: stack.slice(0, 3),
                  chip: 'Event build',
                  live: p.featured ? 'Featured' : (repo ? 'Open source' : 'Student build'),
                  url: demo || repo || '',
                  cta: demo ? 'Live demo' : 'GitHub code',
                  steps,
                  image: cover || '',
                  note: ''
                }, i)}${repo && demo ? `<a class="res-fresh-pill is-verified pj-repo-link" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">GitHub repo ↗</a>` : ''}</div>`;
              }
              return `<div class="ev-proj-mini"><b>${esc(p.title)}</b>${p.team_names ? `<small class="muted">By ${esc(p.team_names)}</small>` : ''}${p.summary ? `<p>${esc(p.summary)}</p>` : ''}${stack.length ? `<div class="ev-proj-tags">${stack.slice(0, 5).map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">${demo ? `<a class="btn sm" style="margin:0" href="${esc(demo)}" target="_blank" rel="noopener noreferrer">Demo ↗</a>` : ''}${repo ? `<a class="btn o sm" style="margin:0" href="${esc(repo)}" target="_blank" rel="noopener noreferrer">Code ↗</a>` : ''}</div></div>`;
            }).join('')}</div>`;
          }).catch(() => {});
        }
      }
      [...root.children].forEach(child => { if (child !== intro && child !== detail) { child.hidden = true; child.style.setProperty('display', 'none', 'important'); } });
      if (!detail.isConnected) root.appendChild(detail);

      if (event) {
        const inlineSlot = $('#gdg-inline-register', detail);
        if (inlineSlot) {
          ensureEventRegisterReady().then((ok) => {
            if (ok && window.GDGEventRegister) {
              window.GDGEventRegister.mountRegistrationWidget(inlineSlot, {
                client,
                event,
                regCounts,
                showEventSelector: false,
                heading: 'Register for this event'
              });
            }
          });
        }
      }
    };
    if (!client) { if (routeSlug || window.__GDG_INVALID_EVENT_ROUTE) renderEventDetail(null); return; }
    const [view, countsMap] = await Promise.all([fetchEvents(client), fetchRegistrationCounts(client)]);
    regCounts = countsMap || {};
    if (view.error) { if (routeSlug) renderEventDetail(null); return; }
    const rows = view.data || [];
    if (window.__GDG_INVALID_EVENT_ROUTE) { renderEventDetail(null); return; }
    if (routeSlug) { renderEventDetail(rows.find(e => e.slug === routeSlug) || null); return; }

    function icsEscape(v) {
      return String(v || '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    }
    function formatIcsUtc(d) {
      return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    }
    function buildEventsIcs(list) {
      const stamp = formatIcsUtc(new Date());
      const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//GDG on Campus SR University//Chapter Calendar//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'X-WR-CALNAME:GDG on Campus SR University',
        'X-WR-TIMEZONE:Asia/Kolkata'
      ];
      list.filter(e => e && e.start_at).forEach(e => {
        const start = new Date(e.start_at);
        if (Number.isNaN(start.getTime())) return;
        const end = e.end_at ? new Date(e.end_at) : new Date(start.getTime() + 2 * 3600000);
        const loc = e.venue || e.join_link || (e.event_mode === 'virtual' ? 'Online Session' : 'SR University, Warangal');
        const link = e.slug ? `${location.origin}/event.html?slug=${encodeURIComponent(e.slug)}` : (e.rsvp_url || e.registration_url || `${location.origin}/events/`);
        const desc = `${e.summary || e.description || ''}\n\nDetails & Registration: ${link}`;
        lines.push(
          'BEGIN:VEVENT',
          `UID:${icsEscape((e.id || e.slug || start.getTime()) + '@gdgsru.pages.dev')}`,
          `DTSTAMP:${stamp}`,
          `DTSTART:${formatIcsUtc(start)}`,
          `DTEND:${formatIcsUtc(end)}`,
          `SUMMARY:${icsEscape(e.title || 'GDG SRU Event')}`,
          `DESCRIPTION:${icsEscape(desc)}`,
          `LOCATION:${icsEscape(loc)}`,
          `URL:${icsEscape(link)}`,
          'END:VEVENT'
        );
      });
      lines.push('END:VCALENDAR');
      return lines.join('\r\n');
    }
    function downloadEventsIcs(list, filename = 'gdg-sru-events.ics') {
      const items = (list || []).filter(e => e && e.start_at);
      if (!items.length) return;
      const blob = new Blob([buildEventsIcs(items)], { type: 'text/calendar;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 200);
    }
    const istDayKey = (iso) => {
      try {
        return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
      } catch { return ''; }
    };
    const istMonthParts = (dateObj) => {
      const s = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit' }).format(dateObj);
      const [y, m] = s.split('-').map(Number);
      return { year: y, month: m - 1 };
    };

    function makeGoogleCalendarUrl(e) {
      if (!e.start_at) return '';
      try {
        const start = new Date(e.start_at);
        const end = e.end_at ? new Date(e.end_at) : new Date(start.getTime() + 2 * 3600000);
        const formatUtc = d => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
        const dates = `${formatUtc(start)}/${formatUtc(end)}`;
        const title = encodeURIComponent(e.title || 'GDG SRU Event');
        const details = encodeURIComponent((e.summary || e.description || '') + '\n\nOfficial RSVP: ' + (e.rsvp_url || e.registration_url || 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/'));
        const location = encodeURIComponent(e.venue || e.join_link || (e.event_mode === 'virtual' ? 'Online Session' : 'SR University, Warangal'));
        return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${dates}&details=${details}&location=${location}`;
      } catch { return ''; }
    }

    const now = Date.now();
    // ── Tier 1: Single Flagship Showcase Banner (Nearest Upcoming Flagship) ──
    const upcomingFlagships = rows.filter(e => e.event_tier === 'flagship' && (e.end_at ? new Date(e.end_at).getTime() >= now : e.start_at ? new Date(e.start_at).getTime() >= now : true));
    const flagship = upcomingFlagships.sort((a,b) => new Date(a.start_at||0) - new Date(b.start_at||0))[0] || rows.find(e => e.featured);

    const featureEl = $('.event-feature', root);
    if (flagship && featureEl) {
      const bannerImg = safeUrl(flagship.banner_url || flagship.image_url);
      const tz = flagship.timezone || 'Asia/Kolkata';
      const whenStr = flagship.start_at ? whenText(flagship.start_at, tz) : 'Date announced soon';
      const speakersText = String(flagship.speakers || flagship.speaker || '').trim();
      const modeText = flagship.event_mode === 'virtual' ? 'Online (Google Meet)' : flagship.event_mode === 'hybrid' ? 'Hybrid Session' : 'In-Person (Campus)';
      const venueText = flagship.venue || (flagship.join_link ? 'Online' : modeText);
      const rsvpTarget = safeUrl(flagship.rsvp_url || flagship.registration_url) || 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/';
      const isFallback = !flagship.rsvp_url && !flagship.registration_url;
      const calUrl = flagship.calendar_enabled ? makeGoogleCalendarUrl(flagship) : '';
      const accent = ['blue','red','yellow','green'].includes(flagship.accent_color) ? flagship.accent_color : 'blue';
      const accentHex = { blue: '#4285f4', red: '#ea4335', yellow: '#fbbc04', green: '#34a853' }[accent];

      featureEl.className = `event-feature flagship-showcase-tier accent-${accent}`;
      featureEl.classList.toggle('has-poster', !!bannerImg);
      if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        featureEl.classList.add('will-settle');
        const settleObs = new IntersectionObserver((entries, obs) => {
          entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-settled'); obs.disconnect(); } });
        }, { threshold: 0.15 });
        settleObs.observe(featureEl);
      } else {
        featureEl.classList.add('is-settled');
      }
      featureEl.style.setProperty('--accent-col', accentHex);
      featureEl.innerHTML = `
        <div class="event-feature-main">
          <div class="event-feature-meta">
            <span class="event-live-dot" style="background:${accentHex}"></span>
            ${esc(String(flagship.category || 'FLAGSHIP EVENT').toUpperCase())} <span class="event-meta-divider">/</span> ${esc(modeText.toUpperCase())}
          </div>
          <h2>${esc(flagship.title)}</h2>
          <p>${esc(flagship.summary || flagship.description || 'Join Google Developer Group on Campus SR University for this flagship session.')}</p>
          <div class="ef-fields">
            <div><small><i style="background:#4285f4"></i>Date & time (IST)</small><b>${esc(whenStr)}</b></div>
            <div><small><i style="background:#ea4335"></i>Venue / Mode</small><b>${esc(venueText)}</b></div>
            <div><small><i style="background:#fbbc04"></i>Speaker</small><b>${esc(speakersText || 'To be announced')}</b></div>
            ${flagship.rsvp_platform ? `<div><small><i style="background:#34a853"></i>Platform</small><b>${esc(flagship.rsvp_platform)}</b></div>` : ''}
          </div>
          <div class="event-feature-actions">
            ${flagship.registration_enabled !== false && flagship.slug
              ? `<a class="btn" href="/events/register/?slug=${encodeURIComponent(flagship.slug)}">Register Now →</a><a class="btn o" href="/event.html?slug=${encodeURIComponent(flagship.slug)}">Event Details</a>`
              : (isFallback
                ? `<a class="btn" href="${esc(rsvpTarget)}" target="_blank" rel="noopener noreferrer">View Chapter Page ↗</a>`
                : `<a class="btn" href="${esc(rsvpTarget)}" target="_blank" rel="noopener noreferrer">RSVP on Official Portal ↗</a>`)
            }
            ${calUrl ? `<a class="btn o" href="${esc(calUrl)}" target="_blank" rel="noopener noreferrer">+ Add to Google Calendar</a>` : ''}
          </div>
        </div>
        <div class="event-feature-side flagship-poster-side">
          ${bannerImg
            ? `<div class="flagship-poster-frame"><img src="${esc(bannerImg)}" alt="${esc(flagship.title)} poster" loading="lazy"></div>`
            : `<div class="flagship-poster-fallback"><span class="cap">FLAGSHIP SHOWCASE</span><b>${esc(flagship.title)}</b><p>Season 2026</p></div>`
          }
        </div>
      `;
    } else if (!flagship && featureEl) {
      // If no upcoming flagship event exists, gracefully hide the static placeholder
      featureEl.style.display = 'none';
    }

    // Pinned next session countdown timer for Home Page
    const pinned = rows.find(e => e.pinned_next_session && e.start_at && new Date(e.start_at) > new Date());
    window.__GDG_PINNED_EVENT = pinned || null;

    const formats = $('.event-formats', root);
    if (!formats) return;
    const section = document.createElement('section'); section.className = 'editorial-collections runtime-events';
    section.innerHTML = `
      <div class="editorial-collections-head">
        <div><span class="cap">CHAPTER CALENDAR</span><h2>Workshops, Talks & Programs.</h2></div>
        <p>Explore hands-on tech sessions, multi-week study jams, and bootcamps at SR University. All tickets and RSVPs are managed through Google's official community platform.</p>
      </div>
      <div class="filter-bar" style="margin:18px 0;flex-wrap:wrap;gap:12px">
        <div class="segmented" role="group" aria-label="Event time" data-runtime-time-wrap>
          <button type="button" data-runtime-time="upcoming" aria-pressed="true">Upcoming</button>
          <button type="button" data-runtime-time="past" aria-pressed="false">Past Events</button>
        </div>
        <div class="segmented" role="group" aria-label="Event view mode">
          <button type="button" data-runtime-view="list" aria-pressed="true">List</button>
          <button type="button" data-runtime-view="calendar" aria-pressed="false">Calendar</button>
        </div>
        <label>Category <select data-runtime-category><option value="all">All categories</option>${[...new Set(['Cloud','AI/ML','Web & Mobile','Open Source',...rows.map(e => e.category).filter(Boolean)])].map(c => `<option>${esc(c)}</option>`).join('')}</select></label>
        <div class="ev-toolbar-right">
          <button type="button" class="btn o sm" data-export-all-ics style="margin:0">Export .ics</button>
          <a class="btn o sm" href="/events/register/" style="margin:0">Registration Page →</a>
        </div>
      </div>
      <div class="editorial-grid g16-row g16-tickets" data-runtime-events></div>
      <div class="ev-cal-shell" data-runtime-calendar hidden></div>
    `;
    formats.parentNode.insertBefore(section, formats);
    const out = $('[data-runtime-events]', section);
    const calOut = $('[data-runtime-calendar]', section);
    const timeWrap = $('[data-runtime-time-wrap]', section);

    const todayKey = istDayKey(new Date().toISOString());
    const initParts = istMonthParts(new Date());
    let viewMode = 'list';
    let calYear = initParts.year;
    let calMonth = initParts.month;
    let selectedDayKey = '';
    let selectedEventId = '';

    // Jump initial calendar month to the next upcoming event if current month is empty
    const nextEv = rows
      .filter(e => e.start_at && new Date(e.start_at).getTime() >= Date.now())
      .sort((a, b) => new Date(a.start_at) - new Date(b.start_at))[0];
    if (nextEv && nextEv.start_at) {
      const np = istMonthParts(new Date(nextEv.start_at));
      const curHasAny = rows.some(e => e.start_at && istDayKey(e.start_at).startsWith(`${calYear}-${String(calMonth + 1).padStart(2, '0')}`));
      if (!curHasAny) { calYear = np.year; calMonth = np.month; }
    }

    const renderCalendar = () => {
      const cat = $('[data-runtime-category]', section).value;
      const scoped = rows.filter(e => e.start_at && (cat === 'all' || e.category === cat));
      const byDay = new Map();
      scoped.forEach(e => {
        const k = istDayKey(e.start_at);
        if (!k) return;
        if (!byDay.has(k)) byDay.set(k, []);
        byDay.get(k).push(e);
      });
      byDay.forEach(list => list.sort((a, b) => new Date(a.start_at) - new Date(b.start_at)));

      const monthStart = new Date(Date.UTC(calYear, calMonth, 1));
      const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(monthStart);
      const firstDow = monthStart.getUTCDay(); // 0 = Sun
      const daysInMonth = new Date(Date.UTC(calYear, calMonth + 1, 0)).getUTCDate();
      const totalCells = Math.ceil((firstDow + daysInMonth) / 7) * 7;
      const monthPrefix = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
      const monthEvents = scoped
        .filter(e => istDayKey(e.start_at).startsWith(monthPrefix))
        .sort((a, b) => new Date(a.start_at) - new Date(b.start_at));
      const nowMs = Date.now();

      const cellsHtml = [];
      for (let i = 0; i < totalCells; i++) {
        const d = new Date(Date.UTC(calYear, calMonth, 1 - firstDow + i));
        const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
        const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const inMonth = m === calMonth;
        const evs = byDay.get(key) || [];
        const cls = ['ev-cal-cell'];
        if (!inMonth) cls.push('is-out');
        if (key === todayKey) cls.push('is-today');
        if (evs.length) cls.push('has-events');
        if (key === selectedDayKey) cls.push('is-selected');
        const ariaLabel = `${new Intl.DateTimeFormat('en-IN', { dateStyle: 'full', timeZone: 'UTC' }).format(d)}${evs.length ? `, ${evs.length} event${evs.length > 1 ? 's' : ''}` : ''}`;

        const pills = evs.slice(0, 2).map(e => {
          const endTs = e.end_at ? new Date(e.end_at).getTime() : new Date(e.start_at).getTime();
          const past = endTs < nowMs;
          const acc = ['blue', 'green', 'red', 'yellow'].includes(e.accent_color) ? e.accent_color : 'blue';
          return `<button type="button" class="ev-cal-pill accent-${acc}${past ? ' is-past' : ''}" data-cal-ev="${esc(e.id)}" data-cal-day="${key}" title="${esc(e.title)}"><i aria-hidden="true"></i><span>${esc(e.title)}</span></button>`;
        }).join('');
        const more = evs.length > 2 ? `<span class="ev-cal-more">+${evs.length - 2} more</span>` : '';
        const dots = evs.slice(0, 4).map(e => {
          const endTs = e.end_at ? new Date(e.end_at).getTime() : new Date(e.start_at).getTime();
          const past = endTs < nowMs;
          const acc = ['blue', 'green', 'red', 'yellow'].includes(e.accent_color) ? e.accent_color : 'blue';
          return `<i class="accent-${acc}${past ? ' is-past' : ''}" aria-hidden="true"></i>`;
        }).join('');

        cellsHtml.push(`<div class="${cls.join(' ')}" ${evs.length ? `role="button" tabindex="0" data-cal-cell="${key}"` : ''} aria-label="${esc(ariaLabel)}">
          <span class="ev-cal-daynum">${day}</span>
          ${pills ? `<div class="ev-cal-pills">${pills}</div>${more}<div class="ev-cal-dots">${dots}</div>` : ''}
        </div>`);
      }

      const activeEv = (selectedEventId && scoped.find(e => e.id === selectedEventId))
        || (selectedDayKey && (byDay.get(selectedDayKey) || [])[0])
        || null;

      let detailHtml = '';
      if (activeEv) {
        const endTs = activeEv.end_at ? new Date(activeEv.end_at).getTime() : new Date(activeEv.start_at).getTime();
        const isPast = endTs < nowMs;
        const cap = Number(activeEv.max_capacity) > 0 ? Number(activeEv.max_capacity) : null;
        const taken = Number(regCounts[activeEv.id] || 0);
        const seatsText = cap != null ? `${Math.max(0, cap - taken)} of ${cap} seats left` : '';
        const whenStr = whenText(activeEv.start_at, activeEv.timezone || 'Asia/Kolkata');
        const modeText = activeEv.event_mode === 'virtual' ? 'Online' : activeEv.event_mode === 'hybrid' ? 'Hybrid' : 'In-Person';
        const gcal = makeGoogleCalendarUrl(activeEv);
        const regHref = activeEv.slug ? `/events/register/?slug=${encodeURIComponent(activeEv.slug)}` : '/events/register/';
        const detHref = activeEv.slug ? `/event.html?slug=${encodeURIComponent(activeEv.slug)}` : '/events/';
        detailHtml = `<div class="ev-cal-detail" role="region" aria-label="Selected event details">
          <div class="ev-cal-detail-head">
            <div>
              <span class="cap" style="color:${isPast ? 'var(--mut)' : '#1a73e8'}">${isPast ? 'Past session' : 'Upcoming'} · ${esc(activeEv.category || 'Community')} · ${esc(modeText)}</span>
              <h3>${esc(activeEv.title)}</h3>
            </div>
            <button type="button" class="ev-cal-btn" data-cal-close-detail aria-label="Close event details">Close</button>
          </div>
          ${activeEv.summary ? `<p class="muted" style="margin:0;font-size:14.5px;line-height:1.55">${esc(activeEv.summary)}</p>` : ''}
          <div class="ev-cal-detail-meta">
            <span><b>When (IST):</b> ${esc(whenStr)}</span>
            ${activeEv.venue ? `<span><b>Venue:</b> ${esc(activeEv.venue)}</span>` : ''}
            ${activeEv.speaker || activeEv.speakers ? `<span><b>Speaker:</b> ${esc(activeEv.speakers || activeEv.speaker)}</span>` : ''}
            ${!isPast && seatsText ? `<span><b>Seats:</b> ${esc(seatsText)}</span>` : ''}
          </div>
          <div class="ev-cal-detail-acts">
            ${!isPast && activeEv.registration_enabled !== false && activeEv.slug ? `<a class="btn sm" href="${esc(regHref)}" style="margin:0">Register Now →</a>` : ''}
            <a class="btn o sm" href="${esc(detHref)}" style="margin:0">Event Details</a>
            ${!isPast && gcal ? `<a class="btn o sm" href="${esc(gcal)}" target="_blank" rel="noopener noreferrer" style="margin:0">+ Google Calendar</a>` : ''}
            <button type="button" class="btn o sm" data-cal-ics="${esc(activeEv.id)}" style="margin:0">Download .ics</button>
          </div>
        </div>`;
      }

      const agendaHtml = monthEvents.length
        ? `<div class="ev-cal-agenda">
            ${monthEvents.map(e => {
              const isPast = (e.end_at ? new Date(e.end_at).getTime() : new Date(e.start_at).getTime()) < nowMs;
              const regHref = e.slug ? `/events/register/?slug=${encodeURIComponent(e.slug)}` : `/event.html?slug=${encodeURIComponent(e.slug || '')}`;
              return `<div class="ev-cal-agenda-item">
                <div>
                  <b>${esc(e.title)}</b>
                  <small>${esc(whenText(e.start_at, e.timezone || 'Asia/Kolkata'))}${e.venue ? ` · ${esc(e.venue)}` : ''} · ${isPast ? 'Completed' : (e.registration_enabled !== false ? 'Open for registration' : 'Scheduled')}</small>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap">
                  <button type="button" class="ev-cal-btn" data-cal-ev="${esc(e.id)}" data-cal-day="${istDayKey(e.start_at)}">Preview</button>
                  <a class="ev-cal-btn" href="${esc(regHref)}">${isPast ? 'Details' : 'Register'} →</a>
                </div>
              </div>`;
            }).join('')}
          </div>`
        : `<p class="muted" style="margin:0;padding:18px 20px;border-radius:14px;border:1px solid var(--ln);background:var(--cd);text-align:center">No events scheduled in ${esc(monthLabel)}. Use the arrows above to browse other months.</p>`;

      calOut.innerHTML = `
        <div class="ev-cal-head">
          <h3 class="ev-cal-month">${esc(monthLabel)}</h3>
          <div class="ev-cal-nav">
            <button type="button" class="ev-cal-btn ev-cal-btn-icon" data-cal-nav="-1" aria-label="Previous month">‹</button>
            <button type="button" class="ev-cal-btn" data-cal-today>Today</button>
            <button type="button" class="ev-cal-btn ev-cal-btn-icon" data-cal-nav="1" aria-label="Next month">›</button>
          </div>
        </div>
        <div class="ev-cal-grid-wrap">
          <div class="ev-cal-dow" aria-hidden="true">
            <span>Sun</span><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span>
          </div>
          <div class="ev-cal-grid" role="grid" aria-label="${esc(monthLabel)} events calendar">
            ${cellsHtml.join('')}
          </div>
        </div>
        <div class="ev-cal-legend">
          <div class="ev-cal-legend-dots">
            <span><i style="background:#4285f4"></i>Workshop / Tech</span>
            <span><i style="background:#34a853"></i>Cloud / Study Jam</span>
            <span><i style="background:#fbbc04"></i>Hackathon</span>
            <span><i style="background:#ea4335"></i>Flagship</span>
            <span><i style="background:var(--mut)"></i>Completed</span>
          </div>
          <span>All times in IST (Asia/Kolkata)</span>
        </div>
        ${detailHtml}
        ${agendaHtml}
      `;

      $$('[data-cal-nav]', calOut).forEach(btn => btn.addEventListener('click', () => {
        const delta = Number(btn.dataset.calNav);
        calMonth += delta;
        if (calMonth < 0) { calMonth = 11; calYear -= 1; }
        if (calMonth > 11) { calMonth = 0; calYear += 1; }
        selectedDayKey = '';
        selectedEventId = '';
        renderCalendar();
      }));
      $('[data-cal-today]', calOut)?.addEventListener('click', () => {
        const p = istMonthParts(new Date());
        calYear = p.year; calMonth = p.month; selectedDayKey = todayKey; selectedEventId = '';
        renderCalendar();
      });
      $$('[data-cal-ev]', calOut).forEach(btn => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedEventId = btn.dataset.calEv;
        selectedDayKey = btn.dataset.calDay || '';
        renderCalendar();
      }));
      $$('[data-cal-cell]', calOut).forEach(cell => {
        const openCell = () => {
          const k = cell.dataset.calCell;
          const evs = byDay.get(k) || [];
          if (!evs.length) return;
          selectedDayKey = k;
          selectedEventId = evs[0].id;
          renderCalendar();
        };
        cell.addEventListener('click', openCell);
        cell.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCell(); } });
      });
      $('[data-cal-close-detail]', calOut)?.addEventListener('click', () => {
        selectedEventId = ''; selectedDayKey = '';
        renderCalendar();
      });
      $('[data-cal-ics]', calOut)?.addEventListener('click', (e) => {
        const ev = scoped.find(x => x.id === e.currentTarget.dataset.calIcs);
        if (ev) downloadEventsIcs([ev], `${ev.slug || 'gdg-sru-event'}.ics`);
      });
    };

    const render = () => {
      if (viewMode === 'calendar') {
        out.hidden = true;
        calOut.hidden = false;
        if (timeWrap) timeWrap.hidden = true;
        renderCalendar();
        return;
      }
      out.hidden = false;
      calOut.hidden = true;
      if (timeWrap) timeWrap.hidden = false;
      const time = $('[data-runtime-time="past"]', section).getAttribute('aria-pressed') === 'true' ? 'past' : 'upcoming';
      const cat = $('[data-runtime-category]', section).value;
      const currentNow = Date.now();
      const filtered = rows.filter(e => {
        // Event counts as past when current time is later than end_at in IST
        const endTs = e.end_at ? new Date(e.end_at).getTime() : (e.start_at ? new Date(e.start_at).getTime() : 0);
        const isPast = endTs < currentNow;
        return (time === 'past' ? isPast : !isPast) && (cat === 'all' || e.category === cat);
      }).sort((a,b) => {
        const tA = new Date(a.start_at||0).getTime();
        const tB = new Date(b.start_at||0).getTime();
        return time === 'past' ? (tB - tA) : (tA - tB);
      });

      if (!filtered.length) {
        out.innerHTML = `<div class="event-vault-empty" style="grid-column:1/-1;width:100%;text-align:center;padding:48px 24px">
          <b style="font-size:20px;display:block;margin-bottom:8px">No ${time} events scheduled in this category.</b>
          <p class="muted" style="max-width:440px;margin:0 auto 20px">Check back for updates or join our community Discord to be the first to know about new sessions.</p>
          <a class="btn" href="https://discord.gg/htSJMNcdZs" target="_blank" rel="noopener noreferrer">Join Community Discord ↗</a>
        </div>`;
        return;
      }

      out.innerHTML = filtered.map((e, idx) => {
        const cap = Number(e.max_capacity) > 0 ? Number(e.max_capacity) : null;
        const taken = Number(regCounts[e.id] || 0);
        const enriched = Object.assign({}, e, {
          no: idx + 1,
          total: cap || e.total || null,
          left: cap != null ? Math.max(0, cap - taken) : (e.left != null ? e.left : null)
        });
        if (enriched.event_tier === 'program' && window.GDG16?.program) {
          return window.GDG16.program(enriched, idx);
        }
        return window.GDG16 ? window.GDG16.ticket(enriched, idx) : '';
      }).join('');
    };

    $$('[data-runtime-time]', section).forEach(b => b.addEventListener('click', () => {
      $$('[data-runtime-time]', section).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      render();
    }));
    $$('[data-runtime-view]', section).forEach(b => b.addEventListener('click', () => {
      viewMode = b.dataset.runtimeView;
      $$('[data-runtime-view]', section).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      render();
    }));
    $('[data-export-all-ics]', section)?.addEventListener('click', () => {
      const cat = $('[data-runtime-category]', section).value;
      const upcoming = rows.filter(e => {
        if (!e.start_at) return false;
        const endTs = e.end_at ? new Date(e.end_at).getTime() : new Date(e.start_at).getTime();
        return endTs >= Date.now() && (cat === 'all' || e.category === cat);
      });
      downloadEventsIcs(upcoming.length ? upcoming : rows, 'gdg-sru-events.ics');
    });
    $('[data-runtime-category]', section).addEventListener('change', render);
    render();
  }
  function blogPostHref(b) {
    const slug = String(b.slug || '').trim() || String(b.id || '').trim() || String(b.title || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `/post.html?slug=${encodeURIComponent(slug)}`;
  }
  function blogReadMeta(b) {
    if (b.reading_time_min) return `${Number(b.reading_time_min)} min read →`;
    if (b.body_md && String(b.body_md).trim()) {
      const words = String(b.body_md).trim().split(/\s+/).filter(Boolean).length;
      return `${Math.max(1, Math.round(words / 200))} min read →`;
    }
    return 'Read story →';
  }
  function renderChildBlogCard(b, pIdx, seriesColor) {
    const key = ['b', 'g', 'y', 'r'].includes(seriesColor) ? seriesColor : ['b', 'g', 'y', 'r'][pIdx % 4];
    return GDG16.blog({
      key,
      tag: b.tag || (b.category ? b.category : `Part ${String(pIdx + 1).padStart(2, '0')}`),
      title: b.title,
      text: b.description || 'Read this story directly on GDG SRU.',
      author: b.author || 'GDG SRU',
      meta: blogReadMeta(b),
      href: blogPostHref(b),
      image: safeUrl(b.image_url) || '',
      external: false
    }, pIdx);
  }

  function renderSeriesCard(s, idx, postsCount) {
    const key = ['b', 'g', 'y', 'r'].includes(s.color) ? s.color : ['b', 'g', 'y', 'r'][idx % 4];
    const palette = {
      b: { a: '#4285f4', a2: '#669df6', deep: '#174ea6', soft: 'rgba(66,133,244,.12)', text: '#1557b0', dkText: '#8ab4f8' },
      g: { a: '#34a853', a2: '#5bb974', deep: '#137333', soft: 'rgba(52,168,83,.13)', text: '#137333', dkText: '#81c995' },
      y: { a: '#fbbc04', a2: '#fdd663', deep: '#b06000', soft: 'rgba(251,188,4,.16)', text: '#8a5600', dkText: '#fdd663' },
      r: { a: '#ea4335', a2: '#ee675c', deep: '#a50e0e', soft: 'rgba(234,67,53,.13)', text: '#c5221f', dkText: '#f28b82' }
    }[key];
    // Iconic Blog Series geometric shapes lit inside a Resource Spotlight-style beam stage
    const shapes = {
      b: `<circle cx="192" cy="96" r="40" fill="#fbbc04" opacity=".92"/><path d="M56 158a54 54 0 0 1 54-54v54z" fill="#ea4335" opacity=".9"/><rect x="74" y="42" width="26" height="26" rx="8" fill="#34a853" opacity=".88" transform="rotate(-12 87 55)"/>`,
      g: `<rect x="170" y="54" width="52" height="52" rx="18" fill="#fbbc04" opacity=".92" transform="rotate(14 196 80)"/><path d="M68 158a48 48 0 0 1 48-48v48z" fill="#4285f4" opacity=".9"/><circle cx="104" cy="64" r="16" fill="#ea4335" opacity=".85"/>`,
      y: `<circle cx="108" cy="96" r="40" fill="#34a853" opacity=".92"/><rect x="158" y="44" width="66" height="24" rx="12" fill="#ea4335" opacity=".9"/><path d="M168 158a44 44 0 0 1 88 0z" fill="#4285f4" opacity=".88"/>`,
      r: `<circle cx="188" cy="92" r="38" fill="#4285f4" opacity=".92"/><rect x="64" y="52" width="54" height="54" rx="16" fill="#fbbc04" opacity=".9" transform="rotate(-10 91 79)"/><circle cx="136" cy="144" r="22" fill="#34a853" opacity=".88"/>`
    }[key];
    const uid = `bsg-${idx}-${key}`;
    const countLabel = postsCount ? `${postsCount} ${postsCount === 1 ? 'story' : 'stories'}` : 'Open';
    const desc = s.description || 'Explore all stories, guides, and tutorials in this series.';
    const href = `/blog/?series=${encodeURIComponent(s.slug || s.id)}`;
    return `<a class="bs-spot bs-spot-${key}" href="${esc(href)}" style="--bs-a:${palette.a};--bs-a2:${palette.a2};--bs-deep:${palette.deep};--bs-soft:${palette.soft};--bs-ink:${palette.text};--bs-ink-dk:${palette.dkText}">
      <div class="bs-spot-stage">
        <svg class="bs-spot-svg" viewBox="0 0 300 184" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <linearGradient id="${uid}" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${palette.a}" stop-opacity=".46"/>
              <stop offset="100%" stop-color="${palette.a}" stop-opacity=".06"/>
            </linearGradient>
          </defs>
          <path d="M150 0v9" stroke="#6f7278" stroke-width="2"/>
          <rect x="128" y="9" width="44" height="14" rx="7" fill="#6f7278"/>
          <rect x="138" y="21" width="24" height="6" rx="3" fill="${palette.a2}"/>
          <path d="M140 27h20l90 157H50z" fill="url(#${uid})"/>
          <g class="bs-spot-shapes">${shapes}</g>
          <ellipse cx="150" cy="172" rx="88" ry="8" fill="${palette.a}" opacity=".32"/>
          <ellipse cx="150" cy="172" rx="46" ry="4" fill="#fff" opacity=".28"/>
        </svg>
        <span class="bs-spot-chip">Series ${String(idx + 1).padStart(2, '0')}</span>
        <span class="bs-spot-live"><i aria-hidden="true"></i>${esc(countLabel)}</span>
      </div>
      <div class="bs-spot-body">
        <span class="bs-spot-kind">Editorial series</span>
        <h3>${esc(s.title)}</h3>
        <p>${esc(desc)}</p>
        <div class="bs-spot-foot">
          <span class="bs-spot-cta">Explore series →</span>
          <span class="bs-spot-who"><i aria-hidden="true">G</i>GDG SRU</span>
        </div>
      </div>
    </a>`;
  }

  async function decorateBlogs(client, root) {
    const hub = $('#blog-series-hub', root);
    if (!hub || !window.GDG16) return;

    let seriesList = DEFAULT_BLOG_SERIES;
    let allBlogs = SEED_BLOG_ENTRIES;

    try {
      const [seriesRes, blogsRes] = await Promise.all([
        fetchBlogSeries(client),
        fetchBlogs(client)
      ]);
      if (seriesRes && !seriesRes.error && Array.isArray(seriesRes.data)) seriesList = seriesRes.data;
      if (blogsRes && !blogsRes.error && Array.isArray(blogsRes.data)) {
        allBlogs = blogsRes.data.filter(b => b.body_md || b.slug || b.id || safeUrl(b.external_url));
      }
    } catch (e) {
      console.warn('Error fetching blogs/series:', e);
    }

    // Map blogs under each series
    const seriesMap = new Map();
    seriesList.forEach(s => seriesMap.set(s.id, { series: s, posts: [] }));
    const standalonePosts = [];

    allBlogs.forEach(b => {
      let matched = false;
      if (b.series_id && seriesMap.has(b.series_id)) {
        seriesMap.get(b.series_id).posts.push(b);
        matched = true;
      } else {
        for (const [, item] of seriesMap.entries()) {
          if (item.series.slug === b.series_id || item.series.title.toLowerCase() === (b.category || '').toLowerCase()) {
            item.posts.push(b);
            matched = true;
            break;
          }
        }
      }
      if (!matched) standalonePosts.push(b);
    });

    function getSeriesSlugFromUrl() {
      const url = new URL(location.href);
      let s = url.searchParams.get('series') || url.searchParams.get('slug');
      if (!s) {
        const m = location.pathname.match(/\/blog\/(?:series\/)?([^/]+)\/?$/);
        if (m && m[1] && !['blog', 'post', 'post.html', 'read', 'series'].includes(m[1].toLowerCase())) s = decodeURIComponent(m[1]);
      }
      return s ? s.toLowerCase() : null;
    }

    function renderView() {
      const activeSlug = getSeriesSlugFromUrl();
      if (activeSlug) {
        let matched = seriesList.find(s => (s.slug || s.id).toLowerCase() === activeSlug || s.id.toLowerCase() === activeSlug);
        if (!matched && activeSlug === 'standalone') {
          matched = { id: 'standalone', title: 'Independent Community Stories', description: 'Stand-alone articles, student retrospectives, and individual project tutorials.', color: 'b' };
        }
        if (matched) {
          renderSeriesDetail(matched);
          return;
        }
      }
      renderSeriesCatalog();
    }

    function renderSeriesCatalog() {
      let cardsHtml = '';
      seriesList.forEach((s, idx) => {
        const item = seriesMap.get(s.id);
        const posts = item ? item.posts : [];
        cardsHtml += renderSeriesCard(s, idx, posts.length);
      });

      if (standalonePosts.length) {
        cardsHtml += GDG16.blog({
          key: 'b',
          tag: 'Community',
          title: 'Independent Stories',
          text: 'Stand-alone articles, student retrospectives, and individual project tutorials from our campus members.',
          author: 'GDG SRU',
          meta: `${standalonePosts.length} ${standalonePosts.length === 1 ? 'story' : 'stories'} \u2197`,
          href: '/blog/?series=standalone',
          external: false
        }, seriesList.length);
      }

      hub.innerHTML = `
      <div class="blog-series-catalog">
        <div class="series-catalog-head">
          <div>
            <span class="cap">EDITORIAL PUBLICATIONS</span>
            <h2>Blog Series</h2>
          </div>
          <p>Curated ongoing series from the chapter. Explore any series to read tutorials, build logs, and campus stories.</p>
        </div>
        <div class="editorial-grid g16-row bs-spot-grid">
          ${cardsHtml}
        </div>
      </div>`;

      // Make cards visible immediately
      $$('.g16-bp, .bs-spot', hub).forEach(card => card.classList.add('in'));

      // Attach SPA navigation handler to series cards
      $$('.g16-bp[href*="series="], .bs-spot[href*="series="]', hub).forEach(card => {
        card.addEventListener('click', (e) => {
          if (!e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) {
            e.preventDefault();
            const href = card.getAttribute('href');
            history.pushState(null, '', href);
            renderView();
            hub.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      });
    }

    function renderSeriesDetail(series) {
      const isStandalone = series.id === 'standalone';
      const posts = isStandalone ? standalonePosts : ((seriesMap.get(series.id) || {}).posts || []);
      const seriesColor = ['b', 'g', 'y', 'r'].includes(series.color) ? series.color : 'b';

      let childCardsHtml = '';
      if (posts.length) {
        childCardsHtml = posts.map((b, pIdx) => renderChildBlogCard(b, pIdx, seriesColor)).join('');
      } else {
        childCardsHtml = `
        <div class="series-empty-slot">
          <b>★ Stories in this series are being written</b>
          <p>Have a build log, tutorial, or lesson that fits this series? Pitch your draft to the editorial team.</p>
          <a class="btn" href="mailto:gdg@sru.edu.in?subject=${encodeURIComponent('GDG SRU Pitch: ' + series.title)}">Pitch a story \u2197</a>
        </div>`;
      }

      hub.innerHTML = `
      <div class="series-detail-view">
        <div class="series-nav-bar">
          <button type="button" class="series-back-btn" data-nav="all">← Back to all series</button>
        </div>

        <div class="series-master-header">
          <span class="cap">${isStandalone ? 'COMMUNITY SPOTLIGHTS' : 'PARENT SERIES'}</span>
          <h2>${esc(series.title)}</h2>
          <p>${esc(series.description || 'Ongoing editorial series from GDG on Campus SR University.')}</p>
        </div>

        <div class="editorial-grid g16-row">
          ${childCardsHtml}
        </div>

        <div class="editorial-bottom" style="margin-top:40px;">
          <p>Have something worth sharing? A short tutorial, a project post-mortem, or a lesson from your first bug is a good start.</p>
          <a href="mailto:gdg@sru.edu.in?subject=GDG%20SRU%20blog%20idea">Send the team your idea \u2197</a>
        </div>
      </div>`;

      // Make cards visible immediately
      $$('.g16-bp', hub).forEach(card => card.classList.add('in'));

      // Attach navigation to back button
      const backBtn = hub.querySelector('.series-back-btn');
      if (backBtn) {
        backBtn.addEventListener('click', (e) => {
          e.preventDefault();
          history.pushState(null, '', '/blog/');
          renderView();
          hub.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }

    // Handle browser forward/back buttons
    window.addEventListener('popstate', renderView);

    // Initial render
    renderView();

    // 3. Update Home Page preview if present
    const homeGrid = $('.blog-home-grid');
    if (homeGrid && allBlogs.length) {
      homeGrid.classList.add('g16-row');
      homeGrid.innerHTML = allBlogs.slice(0, 3).map((b, i) => GDG16.blog({
        key: ['b', 'g', 'y'][i % 3],
        tag: b.category || 'Community',
        title: b.title,
        text: b.description || 'Read this story directly on GDG SRU.',
        author: b.author || 'GDG SRU',
        meta: blogReadMeta(b),
        href: blogPostHref(b),
        image: safeUrl(b.image_url) || '',
        external: false
      }, i)).join('');
    }
  }

  function decorateTeam(client, root) {
    const host = $('[data-team-root]', root);
    if (host && window.GDGTeam) window.GDGTeam.mount(client, host);
  }
  function ensureResourceHubStyles() {
    if ($('#gdg-resource-hub-runtime-css')) return;
    const style=document.createElement('style');style.id='gdg-resource-hub-runtime-css';
    style.textContent=`.resource-hub-runtime{margin:36px 0 12px;color:var(--v8-ink,#202124)}.resource-section-head p{max-width:66ch;color:var(--v8-muted,#5f6368);line-height:1.65}.resource-hub-tabs{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0 26px;border-bottom:1px solid var(--v8-line,#e3e6eb);padding-bottom:12px}.resource-hub-tabs button{display:inline-flex;gap:10px;align-items:center;padding:10px 15px;border:1px solid var(--v8-line,#e3e6eb);border-radius:10px;background:var(--v8-paper,#fff);color:var(--v8-ink,#202124);font:inherit;font-size:14px;font-weight:700;cursor:pointer}.resource-hub-tabs button[aria-selected=true]{background:var(--v8-ink,#202124);border-color:var(--v8-ink,#202124);color:#fff}.resource-hub-tabs button span{display:grid;place-items:center;min-width:22px;height:22px;padding:0 5px;border-radius:99px;background:#80808020;font-size:11px}.resource-section-head{margin-bottom:16px}.resource-hub-tabs button:focus-visible{outline:3px solid #4285f4;outline-offset:3px}`;
    document.head.append(style);
  }
  function accessLabel(type) { return ({free:'Free',free_tier:'Free tier',student_access:'Student access',restricted:'Access required'})[type]||'Resource'; }
  async function decorateResources(client, root) {
    ensureResourceHubStyles();
    const host=$('[data-fs]',root); if(!host)return;
    const showResourceStatus = (title, detail) => {
      host.outerHTML=`<section class="resource-hub-runtime"><div class="event-vault-empty"><b>${esc(title)}</b><p>${esc(detail)}</p></div></section>`;
    };
    if (!client) {
      showResourceStatus('Resources are coming soon.', 'Published resources will appear here.');
      return;
    }
    let view;
    try { view=await fetchResources(client); }
    catch (error) { console.warn('[GDG SRU] Resource Hub request failed.', error); view = { data: DEFAULT_RESOURCES, error: null }; }
    if(view && view.error && (!view.data || !view.data.length)) {
      view = { data: DEFAULT_RESOURCES, error: null };
    }
    const rows = (view && view.data && view.data.length) ? view.data : DEFAULT_RESOURCES;
    const fmtMonthYear = (iso) => {
      if (!iso) return '';
      try { return new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(iso)); }
      catch { return ''; }
    };
    const freshnessMeta = (r) => {
      const st = ['verified', 'needs_review', 'outdated'].includes(r.review_status) ? r.review_status : 'verified';
      const dateStr = fmtMonthYear(r.last_verified_at || r.updated_at);
      if (st === 'outdated') return { status: 'outdated', label: dateStr ? `Outdated · ${dateStr}` : 'Outdated' };
      if (st === 'needs_review') return { status: 'needs_review', label: dateStr ? `Needs review · ${dateStr}` : 'Needs review' };
      if (r.last_verified_at) return { status: 'verified', label: `Verified ${dateStr}` };
      if (r.updated_at) return { status: 'verified', label: `Updated ${dateStr}` };
      return { status: 'verified', label: 'Curated link' };
    };
    const makeCards=(items, section)=>items.length?items.map((r,i)=>{
      const image=safeUrl(r.image_url), url=safeUrl(r.destination_url), access=accessLabel(r.access_type);
      const fm = freshnessMeta(r);
      const steps=[`Access: ${access}.`];
      if(r.eligibility)steps.push(`Eligibility: ${r.eligibility}`);
      if(r.limitations)steps.push(`Limitations: ${r.limitations}`);
      steps.push(`Status: ${fm.label}.`);
      steps.push(url?(section==='gdg'?'Open the material with the button above.':'Visit the resource with the button above.'):'The resource link will be added shortly.');
      const card = GDG16.perk({kind:r.category||r.resource_type||'Resource',title:r.title,text:r.description||'Explore this resource.',tags:[access,r.resource_type&&r.resource_type!==r.category?r.resource_type:''],chip:section==='external'?'Student resource':'GDG SRU library',live:access,url:url,cta:section==='gdg'?'Open material':'Visit resource',steps:steps,image:image||'',note:''},i);
      return `<div class="res-card-wrap">${card}<span class="res-fresh-pill is-${fm.status}" title="Resource freshness status"><i aria-hidden="true"></i>${esc(fm.label)}</span></div>`;
    }).join(''):'<div class="event-vault-empty"><b>No matching resources found.</b><p>Try clearing the freshness filter or check back as the team adds new links.</p></div>';
    const external=rows.filter(r=>r.kind==='external'), gdg=rows.filter(r=>r.kind==='gdg');
    host.outerHTML=`<section class="resource-hub-runtime"><div class="res-fresh-toolbar"><div class="resource-hub-tabs" role="tablist" style="margin:0"><button type="button" role="tab" aria-selected="true" data-resource-tab="external">Free Resources <span>${external.length}</span></button><button type="button" role="tab" aria-selected="false" data-resource-tab="gdg">GDG SRU Library <span>${gdg.length}</span></button></div><label class="res-fresh-filter">Freshness <select data-resource-fresh><option value="all">All statuses</option><option value="verified">Verified</option><option value="needs_review">Needs review</option><option value="outdated">Outdated</option></select></label></div><section class="resource-section-runtime" data-resource-panel="external"><div class="resource-section-head"><h2 class="resource-section-title">Free Resources</h2><p>Tools, courses, creative resources, career help, and more.</p></div><div class="resource-runtime-grid g16-row g16-perks" data-res-grid="external">${makeCards(external,'external')}</div></section><section class="resource-section-runtime" data-resource-panel="gdg" hidden><div class="resource-section-head"><h2 class="resource-section-title">GDG SRU Library</h2><p>Presentations, videos, notes, and materials shared from our events.</p></div><div class="resource-runtime-grid g16-row g16-perks" data-res-grid="gdg">${makeCards(gdg,'gdg')}</div></section></section>`;
    const hub=$('.resource-hub-runtime',root);
    const applyFreshFilter = () => {
      const val = $('[data-resource-fresh]', hub)?.value || 'all';
      const byStatus = (list) => val === 'all' ? list : list.filter(r => freshnessMeta(r).status === val);
      const exList = byStatus(external), gList = byStatus(gdg);
      const eg = $('[data-res-grid="external"]', hub), gg = $('[data-res-grid="gdg"]', hub);
      if (eg) eg.innerHTML = makeCards(exList, 'external');
      if (gg) gg.innerHTML = makeCards(gList, 'gdg');
      const exTabSpan = $('[data-resource-tab="external"] span', hub), gTabSpan = $('[data-resource-tab="gdg"] span', hub);
      if (exTabSpan) exTabSpan.textContent = String(exList.length);
      if (gTabSpan) gTabSpan.textContent = String(gList.length);
    };
    $('[data-resource-fresh]', hub)?.addEventListener('change', applyFreshFilter);
    $$('[data-resource-tab]',hub).forEach(button=>button.addEventListener('click',()=>{
      const tab=button.dataset.resourceTab; $$('[data-resource-tab]',hub).forEach(b=>b.setAttribute('aria-selected',String(b===button)));
      $$('[data-resource-panel]',hub).forEach(panel=>panel.hidden=panel.dataset.resourcePanel!==tab);
    }));
  }
  function decoratePrivacy(root, email) {
    const card=$('.card.pp',root); if(!card)return;
    const contact=String(email||siteDefaults().contactEmail||'');
    card.innerHTML=`<h2>Information we handle</h2><p>Depending on the event, GDG SRU may process the student name, university roll number, email address, and department supplied during registration and verified at event check-in. The source registration platforms maintain their own independent privacy notices.</p><h3>Certificates & on-demand issuing</h3><p>To check eligibility, the certificate portal compares the student name and identifier (roll number or email) entered against the confirmed attendance roster uploaded by authorized chapter leads. Certificate artwork is rendered on demand inside the attendee’s browser using client-side canvas and vector rendering. The website does not store pre-rendered certificate image files.</p><p>To prevent automated enumeration and rate-limit abuse, the certificate verification endpoint uses a salted one-way hash of the requester’s network address and event ID. Personal attendee names are never recorded in rate-limiting counters, and counters expire automatically within 15 minutes.</p><h3>Data retention & automatic purge</h3><p>Attendance records and certificate verification records are kept for one year after the event date and then deleted automatically by scheduled maintenance jobs.</p><h3>Leaderboard & community points</h3><p>Public leaderboards display only the student’s registered name, points, and community rank. Email addresses, phone numbers, and private academic details are never exposed publicly.</p><h3>Cookies & local storage</h3><p>This website uses essential browser storage (such as localStorage for dark/light theme preference) strictly necessary for site functionality. No third-party advertising cookies or trackers are used.</p><h3>Your questions</h3><p>For privacy questions or applicable correction or deletion requests, contact <a href="mailto:${esc(contact)}">${esc(contact)}</a>.</p>`;
  }
  const loadCertEngine = () => {
    if (!document.getElementById('gdg-cert-fonts')) {
      const link = document.createElement('link');
      link.id = 'gdg-cert-fonts';
      link.rel = 'stylesheet';
      // Self-hosted cert fonts — also loaded inside iframe by cert-engine via base64 data URIs
      link.href = '/assets/fonts/cert-fonts.css?v=20261230-fonts1';
      document.head.appendChild(link);
    }
    if (window.GDGCert) return Promise.resolve();
    if (_certEnginePromise) return _certEnginePromise;
    _certEnginePromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = '/assets/js/cert-engine.js?v=20261230-opt1';
      s.onload = resolve;
      s.onerror = () => {
        _certEnginePromise = null;
        reject(new Error('Certificate tools are unavailable right now. Please try again later.'));
      };
      document.head.appendChild(s);
    });
    return _certEnginePromise;
  };
  async function decorateCertificates(client, root) {
    const form=$('#cf',root), result=$('#res',root); if(!form||!result)return;

    // Certificates are created on demand from the uploaded attendance list; nothing is stored.
    form.innerHTML=`<h2>Get your certificate</h2><p>Choose the event you attended, then type your name. If the event registered your roll number or email, enter it as well. If you are on the attendance list, your certificate is created right here.</p><label for="gdg-cert-event"><b>Event</b></label><select id="gdg-cert-event" required><option value="">Choose an event</option></select><label for="gdg-cert-name"><b>Your name</b></label><input id="gdg-cert-name" type="text" autocomplete="name" required minlength="3" maxlength="120" placeholder="Full name as registered"><label for="gdg-cert-id"><b>Roll number or email</b> <span class="muted small" style="font-weight:normal">(optional for name-only sessions)</span></label><input id="gdg-cert-id" type="text" autocomplete="off" maxlength="80" placeholder="Roll number or email (optional if name only)"><button class="btn" type="submit">Create my certificate →</button><p class="sux-privacy-note">Used only for attendance lookup &amp; certificate issuance. Certificates render inside your browser and are never shared with third parties. Anyone can verify a credential ID on the <a href="/verify/">verification page</a>. <a href="/privacy/">Privacy Notice</a></p>`;
    result.innerHTML='';
    if(!client){result.innerHTML='<p class="muted">Certificates will be available after the website is connected to its database.</p>';return;}
    const select=$('#gdg-cert-event',form), nameInput=$('#gdg-cert-name',form), idInput=$('#gdg-cert-id',form), submit=$('button[type=submit]',form);
    let certEvents = [];
    try {
      const { data: rEvents } = await fetchCached('certificate_events', () => client.rpc('list_certificate_events'), 60000);
      if (Array.isArray(rEvents) && rEvents.length) certEvents = rEvents;
    } catch (_) { console.warn('[App] Operation notice:', _); }

    if(!certEvents.length){
      select.disabled=true;nameInput.disabled=true;idInput.disabled=true;submit.disabled=true;
      result.innerHTML=`<div class="event-vault-empty" role="status" style="margin-top:20px;text-align:center;padding:32px 20px"><div style="font-size:36px;margin-bottom:8px">📜</div><b style="font-size:18px;display:block;margin-bottom:6px">Certificates will open after event rosters are published</b><p style="max-width:540px;margin:0 auto 16px;color:var(--mut);font-size:14px;line-height:1.6">Event certificates are issued on-demand from confirmed attendance rosters. Once organizers publish attendance for workshops, you will be able to claim your certificate here.</p><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap"><a class="btn sm" href="/events/">Browse upcoming events →</a><a class="btn o sm" href="/verify/">Verify a credential →</a></div></div>`;
    } else {
      select.disabled=false;nameInput.disabled=false;idInput.disabled=false;submit.disabled=false;
      select.innerHTML = '<option value="">Choose an event</option>' + certEvents.map(e=>`<option value="${esc(e.id)}">${esc(e.title)}</option>`).join('');
    }
    form.addEventListener('submit',async e=>{
      e.preventDefault(); e.stopPropagation();
      const eventId=select.value, name=nameInput.value.trim().replace(/\s+/g,' '), rawId=idInput.value.trim();
      const identifier = rawId || name;
      if(!eventId||name.length<3){result.innerHTML='<p role="alert">Choose an event and enter your full name.</p>';return;}
      submit.disabled=true; const label=submit.textContent; submit.textContent='Checking…'; result.innerHTML='';
      try{
        let claim = null;
        const { data: cData, error: fnErr } = await client.functions.invoke('claim-certificate', {
          body: { event_id: eventId, name, identifier: rawId }
        }).catch(err => ({ data: null, error: err }));
        if (fnErr) {
          const status = fnErr.context?.status ?? fnErr.status ?? 0;
          const box = (role, title, text) => `<div class="event-vault-empty" role="${role}"><b>${title}</b><p style="margin:6px 0;font-size:14px">${text}</p></div>`;
          if (status === 429) {
            result.innerHTML = box('status', 'Too many attempts', 'Please wait a few minutes before trying again.');
          } else if (status === 400) {
            result.innerHTML = box('alert', 'Check your details', 'Enter your full name and, if you have one, your roll number or email exactly as you registered.');
          } else if (status === 401) {
            result.innerHTML = box('alert', 'This page is not set up correctly', 'Please contact the chapter organizers and let them know the certificate page needs attention.');
          } else {
            result.innerHTML = box('alert', 'We could not check right now', 'Please check your connection and try again in a moment.');
          }
          submit.disabled = false; submit.textContent = label;
          return;
        }
        claim = cData;
        if(!claim?.found||!claim?.certificate){
          const mail=typeof currentContactEmail==='string'&&currentContactEmail?` or write to <a href="mailto:${esc(currentContactEmail)}">${esc(currentContactEmail)}</a>`:'';
          result.innerHTML=`<div class="event-vault-empty" role="status"><b>We couldn't find that name in the attendance roster for this event.</b><p>Check the spelling and the event, using the name, roll number or email you registered with${mail}. If multiple attendees have the same name, ask the organisers to correct the attendance list.</p></div>`;return;
        }
        const data=claim.certificate;
        if (!_certTemplateCache) {
          try {
            const tRes = await fetch('/assets/data/certificate-default-template.html');
            if (tRes.ok) _certTemplateCache = await tRes.text();
          } catch (tErr) {
            console.warn('Could not load master certificate template:', tErr);
          }
        }
        if (_certTemplateCache) data.template_html = _certTemplateCache;
        if (!data.template_html) {
          result.innerHTML = '<p role="alert">Could not load certificate template. Please try again later.</p>';
          return;
        }
        await loadCertEngine();
        const built=window.GDGCert.buildDocument(data);
        const verifyUrl = `${location.origin}/verify/?code=${encodeURIComponent(data.credential_id)}`;
        const issueDate = new Date(data.event_start || Date.now());
        const linkedInCertUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent((data.event_title || 'GDG') + ' Certificate')}&organizationName=${encodeURIComponent('Google Developer Groups')}&issueYear=${issueDate.getFullYear()}&issueMonth=${issueDate.getMonth() + 1}&certUrl=${encodeURIComponent(verifyUrl)}&certId=${encodeURIComponent(data.credential_id)}`;
        const postCaption = `🎓 Excited to share that I have earned my Certificate of Participation for "${data.event_title}" from Google Developer Group on Campus SR University!\n\n📜 Credential ID: ${data.credential_id}\n🔗 Verify Credential: ${verifyUrl}\n\nGrateful to the Google Developer Group on Campus SR University team and mentors for the incredible learning experience!\n\n#GoogleDeveloperGroups #GDGSRU #SRUniversity #StudentDevelopers #ContinuousLearning #TechCommunity`;

        result.innerHTML=`<div class="card pp" style="margin-top:20px;border-top:4px solid var(--b)"><div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px"><span class="tag t3">✓ VERIFIED CREDENTIAL</span><span class="cap" style="font-size:12px">Credential ID: <b>${esc(data.credential_id)}</b></span></div><h3 style="margin:0 0 6px">Your certificate is ready</h3><p style="margin:0 0 16px;color:var(--mut)">Awarded to <b>${esc(data.recipient_name)}</b> · <b>${esc(data.event_title)}</b></p><div id="gdg-cert-preview" aria-label="Certificate preview"></div><div class="gdg-cert-actions" style="margin-top:18px;display:flex;flex-wrap:wrap;gap:10px;align-items:center"><button class="btn" type="button" id="gdg-cert-pdf">Download PDF</button><button class="btn o" type="button" id="gdg-cert-png">Download image (.PNG)</button><button class="btn o" type="button" id="gdg-cert-linkedin" style="background:#0a66c2;border-color:#0a66c2;color:#fff">Share to LinkedIn</button><a class="btn o" id="gdg-cert-linkedin-add" target="_blank" rel="noopener" href="${linkedInCertUrl}">+ Add to LinkedIn Profile</a></div><div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--ln);display:flex;flex-wrap:wrap;gap:12px;align-items:center;font-size:13px;color:var(--mut)"><span>Verification link: <a href="/verify/?code=${encodeURIComponent(data.credential_id)}" target="_blank" rel="noopener noreferrer">${esc(location.host)}/verify/?code=${esc(data.credential_id)}</a></span><button type="button" class="btn o sm" id="gdg-cert-copy-btn" style="padding:4px 10px;font-size:12px">Copy link</button><a href="https://twitter.com/intent/tweet?text=${encodeURIComponent('Earned my certificate for ' + data.event_title + ' from @gdgsru! 🎓')}&url=${encodeURIComponent(verifyUrl)}" target="_blank" rel="noopener" style="color:inherit">Share on 𝕏</a><a href="https://api.whatsapp.com/send?text=${encodeURIComponent('Earned my certificate for ' + data.event_title + ' from GDG SRU! Verify: ' + verifyUrl)}" target="_blank" rel="noopener" style="color:inherit">WhatsApp</a></div><div id="gdg-share-assistant" style="display:none;margin-top:16px;background:var(--cd);border:1.5px solid var(--b);border-radius:12px;padding:16px;box-shadow:var(--sh)"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="color:var(--b);font-size:15px">🎉 Ready for LinkedIn!</b><button type="button" id="gdg-share-close" style="background:none;border:none;cursor:pointer;color:var(--mut);font-size:16px" aria-label="Close">✕</button></div><p style="font-size:13px;margin:0 0 10px;line-height:1.5"><b>1.</b> Your certificate banner has been downloaded to your device <i>(and copied to clipboard)</i>.<br><b>2.</b> Your brag post caption has been copied to your clipboard.<br><b>3.</b> In the LinkedIn tab, simply paste (<b>Ctrl+V</b>) your caption and attach your downloaded banner!</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn o sm" id="gdg-copy-caption-again">📋 Copy caption again</button><button type="button" class="btn o sm" id="gdg-redownload-banner">🖼️ Download banner again</button><a class="btn sm" href="${linkedInCertUrl}" target="_blank" rel="noopener">💼 Add to LinkedIn Profile</a></div></div><p id="gdg-cert-note" class="muted small" role="status" style="margin-top:10px"></p></div>`;

        const frame=await window.GDGCert.mount($('#gdg-cert-preview',result),built.html), file=data.credential_id, note=$('#gdg-cert-note',result);
        const fileTitle = `${data.event_title || 'GDG'}_${data.recipient_name || 'Certificate'}`;
        const run=async(btn,fn)=>{btn.disabled=true;note.textContent='Preparing your file…';try{await fn(frame,fileTitle);note.textContent='';}catch(err){note.textContent='The download could not be created. Please try again, or use a different browser.';}finally{btn.disabled=false;}};
        $('#gdg-cert-pdf',result).addEventListener('click',ev=>run(ev.currentTarget,window.GDGCert.downloadPdf));
        $('#gdg-cert-png',result).addEventListener('click',ev=>run(ev.currentTarget,window.GDGCert.downloadPng));

        // LinkedIn Share Button
        const linkedInBtn = $('#gdg-cert-linkedin', result);
        if (linkedInBtn) {
          linkedInBtn.addEventListener('click', async () => {
            linkedInBtn.disabled = true;
            note.textContent = 'Preparing certificate banner and opening LinkedIn…';
            try {
              try { await window.GDGCert.downloadPng(frame, fileTitle); } catch (e) { console.warn('PNG download failed:', e); }
              try { await window.GDGCert.copyPngToClipboard(frame); } catch (e) { console.warn('[App] Operation notice:', e); }
              try {
                if (navigator.clipboard?.writeText) {
                  await navigator.clipboard.writeText(postCaption);
                }
              } catch (e) { console.warn('Clipboard copy failed:', e); }
              const feedUrl = 'https://www.linkedin.com/feed/?shareActive=true&text=' + encodeURIComponent(postCaption);
              try { window.open(feedUrl, '_blank', 'noopener,noreferrer'); } catch (e) { console.warn('[App] Operation notice:', e); }
              const assistant = $('#gdg-share-assistant', result);
              if (assistant) {
                assistant.style.display = 'block';
                assistant.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              }
              note.textContent = 'Certificate banner downloaded and post caption ready for LinkedIn!';
            } catch (err) {
              console.warn('[GDG Cert] LinkedIn sharing helper error:', err);
              note.textContent = 'Please use "Download image" button and share manually.';
            } finally {
              linkedInBtn.disabled = false;
            }
          });
        }

        // Copy Link Button
        $('#gdg-cert-copy-btn', result)?.addEventListener('click', async (ev) => {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(verifyUrl);
            const btn = ev.currentTarget;
            const orig = btn.textContent;
            btn.textContent = '✓ Copied!';
            setTimeout(() => btn.textContent = orig, 2000);
          }
        });

        // Assistant Buttons
        $('#gdg-share-close', result)?.addEventListener('click', () => {
          const a = $('#gdg-share-assistant', result);
          if (a) a.style.display = 'none';
        });
        $('#gdg-copy-caption-again', result)?.addEventListener('click', async (ev) => {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(postCaption);
            const btn = ev.currentTarget;
            const orig = btn.textContent;
            btn.textContent = '✓ Copied!';
            setTimeout(() => btn.textContent = orig, 2000);
          }
        });
        $('#gdg-redownload-banner', result)?.addEventListener('click', () => {
          window.GDGCert.downloadPng(frame, fileTitle);
        });

      }catch(err){result.innerHTML='<p role="alert">Something went wrong while creating your certificate. Please try again.</p>';}
      finally{submit.disabled=false;submit.textContent=label;}
    });
  }
  async function decorateVerification(client, root) {
    const page = (root && root.matches && root.matches('.page-verify')) ? root : $('.page-verify',root); if(!page)return;
    const verifyPathMatch=location.pathname.match(/^\/verify\/([^/]+)\/?$/); const hashPart=(isMultiPage() ? (window.__GDG_VERIFICATION_CODE || new URL(location.href).searchParams.get('code') || (verifyPathMatch ? decodeURIComponent(verifyPathMatch[1]) : '')) : decodeURIComponent(location.hash.split('/').slice(1).join('/')||'')).trim();
    const id=hashPart ? hashPart.toUpperCase() : '';
    const intro=$('.page-intro',page);
    const main=`<section class="card pp" style="margin-top:24px;max-width:760px"><h2>Verify a GDG SRU certificate</h2><p>Enter the certificate ID printed on the document or open the verification link supplied with it.</p><form id="gdg-verify-form"><label for="gdg-verify-id"><b>Certificate ID</b></label><input id="gdg-verify-id" required autocomplete="off" autocapitalize="characters" placeholder="GDGSRU-ABC123…" value="${esc(id)}"><button class="btn" type="submit">Verify certificate →</button></form><div id="gdg-verify-result" aria-live="polite"></div></section>`;
    const old=$('#vcard-async-box',page); if(old) old.remove();
    const existing=$('.gdg-runtime-verification',page);if(existing)return;
    const wrap=document.createElement('div');wrap.className='gdg-runtime-verification';wrap.innerHTML=main;page.appendChild(wrap);
    const form=$('#gdg-verify-form',wrap), out=$('#gdg-verify-result',wrap);
    const renderVerifiedRow = (row, code) => {
      const verifyUrl = `${location.origin}/verify/?code=${encodeURIComponent(code)}`;
      const profileUrl = `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent((row.event_title || 'GDG') + ' Certificate')}&organizationName=${encodeURIComponent('Google Developer Groups')}&issueYear=${new Date().getFullYear()}&issueMonth=${new Date().getMonth() + 1}&certUrl=${encodeURIComponent(verifyUrl)}&certId=${encodeURIComponent(code)}`;
      out.innerHTML=`
        <div class="card pp" style="margin-top:18px;border-left:5px solid ${row.status==='verified'?'var(--g)':'var(--r)'}">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px">
            <span class="tag ${row.status==='verified'?'t3':'t2'}">${row.status==='verified'?'✓ OFFICIALLY VERIFIED':'REVOKED CREDENTIAL'}</span>
            <span class="cap" style="font-size:12px">Credential ID: <b>${esc(code)}</b></span>
          </div>
          <h3 style="margin:0 0 6px">${row.status==='verified'?'Certificate verified successfully':'Certificate status: Revoked'}</h3>
          <p style="margin:0 0 16px;color:var(--mut)">Officially registered with <b>Google Developer Group on Campus · SR University</b>.</p>
          
          <div style="background:var(--cd);padding:14px 18px;border-radius:12px;border:1px solid var(--ln);margin-bottom:16px">
            <div style="margin-bottom:6px"><b>Recipient:</b> <span style="font-size:17px;font-weight:700;color:var(--b)">${esc(row.recipient_name)}</span></div>
            <div style="margin-bottom:6px"><b>Event:</b> <span>${esc(row.event_title)}</span></div>
            ${row.event_date ? `<div style="margin-bottom:6px"><b>Event Date:</b> <span>${esc(row.event_date)}</span></div>` : ''}
            <div><b>Status:</b> <span style="color:${row.status==='verified'?'var(--g)':'var(--r)'};font-weight:700">${row.status==='verified'?'Active & authentic':'Revoked by chapter administration'}</span></div>
            ${row.details_updated_at ? `<div style="margin-top:8px;font-size:12px;color:var(--mut)"><b>Details last updated:</b> <span>${new Date(row.details_updated_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span></div>` : ''}
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <button type="button" class="btn o sm" id="gdg-copy-vlink">🔗 Copy verification link</button>
            ${row.status==='verified'?`<a class="btn o sm" target="_blank" rel="noopener" href="${profileUrl}">💼 Add to LinkedIn Profile</a>`:''}
            <a class="btn sm" href="/certificates/">Get your own certificate →</a>
          </div>
          <p id="gdg-vlink-note" class="muted small" role="status" style="margin-top:8px"></p>
        </div>`;
      $('#gdg-copy-vlink', out)?.addEventListener('click', async (ev) => {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(verifyUrl);
          const btn = ev.currentTarget;
          const orig = btn.textContent;
          btn.textContent = '✓ Copied!';
          setTimeout(() => btn.textContent = orig, 2000);
        }
      });
    };
    const run=async code=>{
      if(!client){out.innerHTML='<p role="alert">Certificate verification is unavailable right now. Please try again later.</p>';return;}
      out.innerHTML='<p class="muted">Checking the official registry…</p>';
      const {data,error}=await client.rpc('verify_certificate',{p_code:code});
      const row=Array.isArray(data)?data[0]:data;
      if(error||!row){
        out.innerHTML=`<div class="event-vault-empty" role="status" style="margin-top:16px"><b>Certificate not found.</b><p>We could not find an active certificate matching <code>${esc(code)}</code>. Double check the ID, or visit the <a href="/certificates/">Certificates page</a> to claim your credential.</p></div>`;
        return;
      }
      renderVerifiedRow(row, code);
    };
    form.addEventListener('submit',e=>{e.preventDefault();run($('#gdg-verify-id',form).value.trim().toUpperCase());});
    if(id) run(id);
  }
  async function decorateEventRegister(client, root) {
    const ready = await ensureEventRegisterReady();
    const mount = $('#gdg-event-register-root', root) || root;
    if (!ready || !window.GDGEventRegister) {
      mount.innerHTML = '<div class="card pp"><p>Could not initialize the registration form. Please refresh and try again.</p></div>';
      return;
    }
    if (!client) {
      await window.GDGEventRegister.renderDedicatedRegistrationPage({
        client: null,
        root,
        events: [],
        regCounts: {},
        initialSlug: window.__GDG_EVENT_SLUG || ''
      });
      return;
    }
    const [view, regCounts] = await Promise.all([fetchEvents(client), fetchRegistrationCounts(client)]);
    const events = (!view.error && Array.isArray(view.data)) ? view.data : [];
    await window.GDGEventRegister.renderDedicatedRegistrationPage({
      client,
      root,
      events,
      regCounts: regCounts || {},
      initialSlug: window.__GDG_EVENT_SLUG || ''
    });
  }
  function decorateCurrentPage(client, contactEmail=currentContactEmail) {
    const app=$('#app');if(!app)return;
    contactEmail = contactEmail || currentContactEmail;
    const root = $('.page-events',app); if(root&&!pageDecorated.has(root)){pageDecorated.add(root);decorateEvents(client,root);}
    const regRoot = $('.page-event-register',app); if(regRoot&&!pageDecorated.has(regRoot)){pageDecorated.add(regRoot);decorateEventRegister(client,regRoot);}
    const blogRoot=$('.page-blogs',app);if(blogRoot&&!pageDecorated.has(blogRoot)){pageDecorated.add(blogRoot);decorateBlogs(client,blogRoot);}
    const teamRoot=$('.page-team',app);if(teamRoot&&!pageDecorated.has(teamRoot)){pageDecorated.add(teamRoot);decorateTeam(client,teamRoot);}
    const resourceRoot=$('.page-perks',app);if(resourceRoot&&!pageDecorated.has(resourceRoot)){pageDecorated.add(resourceRoot);decorateResources(client,resourceRoot);}
    const privacyRoot=$('.page-privacy',app);if(privacyRoot&&!pageDecorated.has(privacyRoot)){pageDecorated.add(privacyRoot);decoratePrivacy(privacyRoot,contactEmail);}
    const certRoot=$('.page-certificates',app);if(certRoot&&!pageDecorated.has(certRoot)){pageDecorated.add(certRoot);decorateCertificates(client,certRoot);}
    const verifyRoot=$('.page-verify',app);if(verifyRoot&&!pageDecorated.has(verifyRoot)){pageDecorated.add(verifyRoot);decorateVerification(client,verifyRoot);}
  }
  function setUpObservers(client) {
    if (!isMultiPage()) window.addEventListener('hashchange', () => {
      if (/^\/events\/[^/]+$/.test(location.pathname) && location.hash !== '#events') { delete window.__GDG_EVENT_SLUG; delete window.__GDG_INVALID_EVENT_ROUTE; }
      rewriteNavigation(); setTimeout(() => { updateHome(client); decorateCurrentPage(client); }, 100);
    });
  }
  function updateMainMenuSocials(email) {
    const side = $('.menu-side');
    if (!side) return;
    if (email) {
      $$('a[href^="mailto:"]', side).forEach(a => a.href = `mailto:${email}`);
      $$('a', side).forEach(a => { if (a.textContent.includes('gdg@sru.edu.in')) a.textContent = email; });
    }
  }
  function startWithConfig() {
    // supabase-js and config.js load in parallel and never block rendering.
    const loadScript = (src) => new Promise((resolve) => {
      const el = document.createElement('script'); el.src = src; el.async = true;
      el.onload = () => resolve(true); el.onerror = () => resolve(false);
      document.head.appendChild(el);
    });
    const SUPABASE_JS = '/assets/js/vendor/supabase.js';
    const sdkReady = window.supabase?.createClient ? Promise.resolve(true) : loadScript(SUPABASE_JS);
    Promise.all([loadScript('/config.js'), sdkReady]).then(([configOk]) => {
      if (!configOk) { console.warn('[GDG SRU] Supabase configuration is missing. Add site/config.js before enabling live data.'); renderHomeTracks([]); return; }
      const url = window.SUPABASE_URL, key = window.SUPABASE_ANON_KEY;
      if (!url || !key || /YOUR-PROJECT|YOUR-ANON-KEY|placeholder/i.test(`${url} ${key}`) || !window.supabase?.createClient) {
        const fallbackEmail = siteDefaults().contactEmail || '';
        const applyFallback = () => {
          renderHomeTracks([]);
          rewriteNavigation(); rewriteSettingsLinks(DEFAULTS(), fallbackEmail); renderJoinSocialCards(DEFAULTS());
          applySecondaryContactEmail(siteDefaults().secondaryContactEmail || '');
          updateMainMenuSocials(fallbackEmail); decorateCurrentPage(null, fallbackEmail);
          updateHomeBlogs(null);
        };
        applyFallback();
        const appRoot=$('#app'); if(appRoot) new MutationObserver(applyFallback).observe(appRoot,{childList:true});
        if (!isMultiPage()) window.addEventListener('hashchange',()=>{ if (/^\/events\/[^/]+$/.test(location.pathname) && location.hash !== '#events') { delete window.__GDG_EVENT_SLUG; delete window.__GDG_INVALID_EVENT_ROUTE; } setTimeout(applyFallback,80); });
        return;
      }
      let client;
      try { client = window.supabase.createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }); window.supabaseClient = client; }
      catch (error) { console.warn('[GDG SRU] Supabase configuration could not be read.', error); renderHomeTracks([]); return; }
      const apply = async () => {
        let settings = {};
        try {
          const { data, error } = await fetchCached('site_settings', () => client.from('public_site_settings').select('key,value'));
          if (!error) settings = Object.fromEntries((data || []).map(r => [r.key, r.value]));
        } catch (error) { console.warn('[GDG SRU] Shared settings not available.', error); }
        const configuredSocials = Array.isArray(settings.social_links) ? settings.social_links : [];
        const socials = DEFAULTS().map(d => ({ ...d, ...(configuredSocials.find(s => s.key === d.key) || {}) }));
        configuredSocials.filter(s => !DEFAULTS().some(d => d.key === s.key)).forEach(s => socials.push(s));
        const contactEmail = String(getSetting(settings, 'contact_email') || siteDefaults().contactEmail || '');
        const secondaryContactEmail = String(getSetting(settings, 'secondary_contact_email') || siteDefaults().secondaryContactEmail || '');
        currentClient = client; currentSettings = settings; currentContactEmail = contactEmail; currentSecondaryContactEmail = secondaryContactEmail;
        rewriteSettingsLinks(socials, contactEmail);
        renderJoinSocialCards(socials);
        applySecondaryContactEmail(secondaryContactEmail);
        applyHomepageText(settings);
        applyBrandLogo(settings);
        applyAnnouncementBar(settings);
        applyEventsPlaceholder(settings);
        updateMainMenuSocials(contactEmail);
        rewriteNavigation();
        if (enforcePageVisibility(settings)) return;
        updateHome(client);
        decorateCurrentPage(client, contactEmail);
        const app = $('#app');
        if (app) {
          let lastHash = location.hash;
          let appMutTimer = null;
          new MutationObserver(() => {
            if (location.hash !== lastHash) lastHash = location.hash;
            if (appMutTimer) clearTimeout(appMutTimer);
            appMutTimer = setTimeout(() => {
              appMutTimer = null;
              rewriteSettingsLinks(socials, contactEmail);
              renderJoinSocialCards(socials);
              applySecondaryContactEmail(secondaryContactEmail);
              applyHomepageText(settings);
              applyBrandLogo(settings);
              rewriteNavigation();
              if (isMultiPage() ? currentRouteKey() === 'leaderboard' : location.hash === '#leaderboard') renderLeaderboard(client);
              decorateCurrentPage(client, contactEmail);
            }, 60);
          }).observe(app, { childList: true });
        }
        setUpObservers(client);
        installHomepageRefresh(client);
      };
      apply();

      // Real-time synchronization when admin saves in Mission Control (across tabs)
      window.addEventListener('storage', (e) => {
        if (e.key === 'gdg_site_synced') {
          try { sessionStorage.removeItem('gdg_announcement_cache'); } catch (_) {}
          _queryCache.clear();
          apply();
        }
      });

      // Automatically revalidate content when user switches back to this tab
      let lastVisibleSync = Date.now();
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - lastVisibleSync > 25000) {
          lastVisibleSync = Date.now();
          _queryCache.delete('site_settings');
          _queryCache.delete('events');
          _queryCache.delete('blogs');
          apply();
        }
      });
    });
  }
  function normaliseUnsupportedHash() {
    if (isMultiPage()) return;
    const raw = location.hash.slice(1);
    if (!raw) return;
    const page = decodeURIComponent(raw).split('/')[0];
    const allowed = new Set(['home','events','event-register','register','team','blogs','blog','join','contact','certificates','verify','leaderboard','perks','resources','privacy','about','home-blogs','404']);
    if (!allowed.has(page)) { history.replaceState(null, '', '/events'); location.reload(); return; }
  }
  window.GDGSearchData = {
    load: async () => {
      const client = currentClient || window.supabaseClient || null;
      if (!client) {
        return {
          events: [],
          blogs: [],
          blogSeries: DEFAULT_BLOG_SERIES || [],
          resources: DEFAULT_RESOURCES || [],
          projects: []
        };
      }
      const [ev, bl, bs, rs, pr] = await Promise.all([
        fetchEvents(client).catch(() => ({ data: [] })),
        fetchBlogs(client).catch(() => ({ data: [] })),
        fetchBlogSeries(client).catch(() => ({ data: [] })),
        fetchResources(client).catch(() => ({ data: [] })),
        fetchProjects(client).catch(() => ({ data: [] }))
      ]);
      return {
        events: Array.isArray(ev?.data) ? ev.data : [],
        blogs: Array.isArray(bl?.data) ? bl.data : [],
        blogSeries: (Array.isArray(bs?.data) && bs.data.length) ? bs.data : (DEFAULT_BLOG_SERIES || []),
        resources: (Array.isArray(rs?.data) && rs.data.length) ? rs.data : (DEFAULT_RESOURCES || []),
        projects: Array.isArray(pr?.data) ? pr.data : []
      };
    }
  };
  syncPathToHash();
  normaliseUnsupportedHash();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startWithConfig, { once: true });
  else startWithConfig();
})();
