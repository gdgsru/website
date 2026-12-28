/* GDG SRU · Brand Asset Portal — Auth Gate & Private Supabase Storage Loader
 *
 * Security model:
 *   - Reuses Mission Control's Auth0 (`mc_auth0_session` in sessionStorage) or Supabase Auth session.
 *   - Verifies `verify_and_link_admin()` server-side and requires `is_owner === true`
 *     OR `permissions.brand_portal === true`.
 *   - Actual brand files, template previews, hi-res images, and manifests live inside the
 *     PRIVATE Supabase Storage bucket `brand-portal-assets` (enforced by RLS `public.has_perm('brand_portal')`).
 *   - Generates short-lived signed URLs in batch (50-min client cache) so authorized users get
 *     instant previews & client-side ZIP downloads without any public asset URLs.
 */
(function () {
  'use strict';

  const BUCKET = 'brand-portal-assets';
  const BASE = '/brand-portal';
  const TTL_SEC = 3600;
  const CACHE_MS = 50 * 60 * 1000;
  const urlCache = new Map(); // path -> { url, exp }

  // Hide content until access is verified so unauthorized users never see a flash of UI.
  const hideStyle = document.createElement('style');
  hideStyle.id = 'bp-gate-hide';
  hideStyle.textContent = 'html.bp-checking body { visibility: hidden !important; }';
  document.documentElement.classList.add('bp-checking');
  (document.head || document.documentElement).appendChild(hideStyle);

  function showBlocked(title, message, showSignIn) {
    document.documentElement.classList.remove('bp-checking');
    const hs = document.getElementById('bp-gate-hide');
    if (hs) hs.remove();
    const paint = () => {
      document.title = `${title} · GDG SRU Brand Portal`;
      document.body.innerHTML = `
        <main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#f8f9fa;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#202124">
          <div style="max-width:460px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:18px;padding:32px;box-shadow:0 12px 32px -18px rgba(32,33,36,.22);text-align:center">
            <div style="width:52px;height:52px;border-radius:14px;background:#fef3f2;color:#d93025;display:grid;place-items:center;margin:0 auto 16px">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
            </div>
            <h1 style="margin:0 0 8px;font-size:21px;font-weight:700;letter-spacing:-.02em">${title}</h1>
            <p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:#5f6368">${message}</p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
              <a href="/admin/" style="display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:999px;background:#1a73e8;color:#fff;font-size:14px;font-weight:600;text-decoration:none">${showSignIn ? 'Sign in via Mission Control' : 'Back to Mission Control'}</a>
            </div>
          </div>
        </main>`;
    };
    if (document.body) paint();
    else document.addEventListener('DOMContentLoaded', paint, { once: true });
  }

  function reveal() {
    document.documentElement.classList.remove('bp-checking');
    const hs = document.getElementById('bp-gate-hide');
    if (hs) hs.remove();
  }

  let sb = null;
  let authProvider = null;

  async function initClient() {
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY || !window.supabase?.createClient) {
      throw new Error('Supabase configuration is missing.');
    }
    // 1. Prefer Auth0 session shared from /admin/ (same-origin sessionStorage)
    const auth0Token = window.MCAuth0?.getToken?.();
    if (auth0Token) {
      authProvider = 'auth0';
      sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
        accessToken: async () => window.MCAuth0.getToken()
      });
      return { email: window.MCAuth0.getUser?.()?.email || '', name: window.MCAuth0.getUser?.()?.name || '' };
    }
    // 2. Fallback to persisted Supabase Auth session
    const sbBase = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
    const { data } = await sbBase.auth.getSession();
    if (data?.session?.user) {
      authProvider = 'supabase';
      sb = sbBase;
      return { email: data.session.user.email || '', name: data.session.user.user_metadata?.full_name || '' };
    }
    return null;
  }

  async function signMany(paths) {
    await ready;
    const clean = [...new Set((paths || []).map((p) => String(p || '').replace(/^\/+/, '')).filter(Boolean))];
    const out = {};
    const need = [];
    const now = Date.now();
    for (const p of clean) {
      const cached = urlCache.get(p);
      if (cached && cached.exp > now) out[p] = cached.url;
      else need.push(p);
    }
    // Chunk in batches of 100 for Supabase Storage API
    for (let i = 0; i < need.length; i += 100) {
      const chunk = need.slice(i, i + 100);
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(chunk, TTL_SEC);
      if (error) throw error;
      for (const row of (data || [])) {
        if (row.path && row.signedUrl) {
          out[row.path] = row.signedUrl;
          urlCache.set(row.path, { url: row.signedUrl, exp: now + CACHE_MS });
        }
      }
    }
    return out;
  }

  async function signUrl(storagePath) {
    const clean = String(storagePath || '').replace(/^\/+/, '');
    if (!clean) return '';
    const map = await signMany([clean]);
    return map[clean] || '';
  }

  async function fetchPrivateJson(manifestPath) {
    const url = await signUrl(manifestPath);
    if (!url) throw new Error(`Could not sign ${manifestPath}. Make sure the private bucket is populated.`);
    const r = await fetch(url);
    if (!r.ok) throw new Error(`Failed to load ${manifestPath} (${r.status})`);
    return r.json();
  }

  let assetsPromise = null;
  function getAssets() {
    if (!assetsPromise) {
      assetsPromise = (async () => {
        const data = await fetchPrivateJson('manifests/brand-assets.json');
        const paths = (data.items || []).map((i) => i.storagePath).filter(Boolean);
        const signed = await signMany(paths);
        const items = (data.items || []).map((i) => ({
          ...i,
          file: signed[i.storagePath] || ''
        }));
        return { categories: data.categories || [], items };
      })().catch((e) => { assetsPromise = null; throw e; });
    }
    return assetsPromise;
  }

  let tplPromise = null;
  function getTemplates() {
    if (!tplPromise) {
      tplPromise = (async () => {
        const m = await fetchPrivateJson('manifests/templates.json');
        const items = (m.sections || []).flatMap((s) => (s.groups || []).flatMap((g) => g.items || []));
        const signed = await signMany(items.map((it) => `media/templates/${it.file}`));
        const sections = (m.sections || []).map((s) => ({
          ...s,
          groups: (s.groups || []).map((g) => ({
            ...g,
            items: (g.items || []).map((it) => ({
              ...it,
              url: signed[`media/templates/${it.file}`] || ''
            }))
          }))
        }));
        return { ...m, sections };
      })().catch((e) => { tplPromise = null; throw e; });
    }
    return tplPromise;
  }

  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (window.JSZip) return resolve();
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Could not load ZIP library.'));
      document.head.appendChild(s);
    });
  }

  async function downloadZip(items, zipName) {
    await ready;
    if (!items || !items.length) return;
    if (items.length === 1) {
      const it = items[0];
      const u = it.file || await signUrl(it.storagePath);
      const a = document.createElement('a');
      a.href = u;
      a.download = it.fileName || 'asset';
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    await loadScriptOnce(`${BASE}/vendor/jszip.min.js`);
    const zip = new window.JSZip();
    const map = await signMany(items.map((i) => i.storagePath).filter(Boolean));
    await Promise.all(items.map(async (it) => {
      const u = map[it.storagePath] || it.file;
      if (!u) return;
      const resp = await fetch(u);
      if (!resp.ok) return;
      const blob = await resp.blob();
      zip.file(it.path || it.fileName, blob);
    }));
    const out = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(out);
    const a = document.createElement('a');
    a.href = url;
    a.download = zipName || 'gdg-sru-brand-assets.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function signOut() {
    try {
      if (authProvider === 'auth0' && window.MCAuth0) {
        window.MCAuth0.logout({ federated: false });
        location.href = '/admin/';
        return;
      }
      if (sb) await sb.auth.signOut();
    } catch (_) {}
    location.href = '/admin/';
  }

  const ready = (async () => {
    try {
      const user = await initClient();
      if (!user) {
        showBlocked(
          'Sign in required',
          'The GDG SRU Brand Asset Portal is private. Sign in through Mission Control with an authorized organizer account.',
          true
        );
        throw new Error('UNAUTHENTICATED');
      }
      const { data: chk, error } = await sb.rpc('verify_and_link_admin');
      if (error || !chk || chk.allowed !== true) {
        showBlocked(
          'Access restricted',
          'Your account is not authorized to open the Brand Asset Portal. Ask a chapter Owner to grant you access in Mission Control → Access & Roles.',
          false
        );
        throw new Error('FORBIDDEN');
      }
      const perms = (chk.permissions && typeof chk.permissions === 'object') ? chk.permissions : {};
      const isOwner = chk.is_owner === true || (chk.is_owner !== false && Object.keys(perms).length === 0);
      const canManage = isOwner || perms.brand_portal_manage === true;
      const allowed = isOwner || perms.brand_portal === true || canManage;
      if (!allowed) {
        showBlocked(
          'Brand Portal locked',
          'You have access to Mission Control, but the <b>Brand Asset Portal</b> checkbox has not been enabled for your account yet. Ask an Owner to enable it in Access & Roles.',
          false
        );
        throw new Error('NO_BRAND_PORTAL_PERM');
      }
      api.user = {
        email: chk.email || user.email || '',
        name: chk.display_name || user.name || chk.email || user.email || 'Organizer',
        isOwner,
        canManage
      };
      reveal();
      return api.user;
    } catch (err) {
      if (!['UNAUTHENTICATED', 'FORBIDDEN', 'NO_BRAND_PORTAL_PERM'].includes(err?.message)) {
        showBlocked(
          'Could not verify access',
          String(err?.message || 'Unable to verify your Mission Control session right now. Please reopen from Mission Control.'),
          true
        );
      }
      throw err;
    }
  })();

  // Prevent unhandled-rejection noise on blocked views while keeping `ready` rejected for callers.
  ready.catch(() => {});

  async function getTeamMembers() {
    await ready;
    const { data, error } = await sb.from('public_team_list')
      .select('id,full_name,role,department,photo_url,email')
      .order('sort_order', { ascending: true })
      .limit(100);
    if (!error && Array.isArray(data)) return data;
    const fallback = await sb.from('team_members')
      .select('id,full_name,role,department,photo_url')
      .order('sort_order', { ascending: true })
      .limit(100);
    return fallback.data || [];
  }

  async function getEvents() {
    await ready;
    const { data, error } = await sb.from('events')
      .select('id,title,slug,start_at,venue,event_mode,status')
      .order('start_at', { ascending: false })
      .limit(50);
    if (!error && Array.isArray(data)) return data;
    const pub = await sb.from('public_event_list')
      .select('id,title,slug,start_at,venue,event_mode')
      .order('start_at', { ascending: false })
      .limit(50);
    return pub.data || [];
  }

  async function getEventAttendees(eventId) {
    await ready;
    if (!eventId) return [];
    const r = await sb.from('event_registrations')
      .select('full_name,checked_in_at,status')
      .eq('event_id', eventId)
      .not('checked_in_at', 'is', null)
      .order('full_name', { ascending: true });
    if (!r.error && Array.isArray(r.data) && r.data.length) {
      return r.data.map((x) => String(x.full_name || '').trim()).filter(Boolean);
    }
    const r2 = await sb.from('attendance_records')
      .select('attendee_name,student_name,full_name')
      .eq('event_id', eventId)
      .limit(500);
    if (!r2.error && Array.isArray(r2.data)) {
      return r2.data.map((x) => String(x.full_name || x.student_name || x.attendee_name || '').trim()).filter(Boolean);
    }
    return [];
  }

  async function logAction(action, record) {
    try {
      await ready;
      if (!sb) return;
      await sb.from('audit_logs').insert({
        action: String(action || 'view').slice(0, 40),
        table_name: 'brand_portal',
        record_id: String(record || '').slice(0, 160)
      });
    } catch (_) { /* supplementary audit log */ }
  }

  const api = {
    base: BASE,
    bucket: BUCKET,
    ready,
    user: null,
    signUrl,
    signMany,
    getAssets,
    getTemplates,
    downloadZip,
    getTeamMembers,
    getEvents,
    getEventAttendees,
    logAction,
    signOut,
    getClient: () => sb
  };

  window.GDGBrandPortal = api;
})();
