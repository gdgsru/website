/* GDG SRU · Shared Auth, RBAC, Storage Signing & Data Core
 * Single source of truth used by:
 *   - Mission Control (/admin/)
 *   - Brand Asset Portal (/brand-portal/ -> upcoming /studio/)
 *   - ID Card Portal (/id-portal/ -> upcoming /studio/)
 *
 * Eliminates drift between Auth0 session reading, `verify_and_link_admin()`,
 * `isOwner` / `can(perm)` checks, private Storage signed URLs, and audit logs.
 */
(function () {
  'use strict';

  const DEFAULT_TTL_SEC = 3600;
  const DEFAULT_CACHE_MS = 50 * 60 * 1000;

  function makeEsc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  /**
   * Create a Supabase client preferring the shared same-origin Auth0 PKCE token
   * (`window.MCAuth0` in sessionStorage), falling back to a persisted Supabase Auth session.
   * Returns `{ client, user, provider }` or `null` if unauthenticated.
   */
  async function initClient() {
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY || !window.supabase?.createClient) {
      throw new Error('Supabase configuration is missing.');
    }
    const auth0Token = window.MCAuth0?.getToken?.();
    if (auth0Token) {
      const client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
        accessToken: async () => window.MCAuth0.getToken()
      });
      const u = window.MCAuth0.getUser?.() || {};
      return {
        client,
        provider: 'auth0',
        user: { email: u.email || '', name: u.name || u.email || '', id: u.sub || '' }
      };
    }
    const sbBase = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
    const { data } = await sbBase.auth.getSession();
    if (data?.session?.user) {
      const su = data.session.user;
      return {
        client: sbBase,
        provider: 'supabase',
        user: { email: su.email || '', name: su.user_metadata?.full_name || su.email || '', id: su.id || '' }
      };
    }
    return null;
  }

  /**
   * Normalize the response from `public.verify_and_link_admin()` (with legacy fallback).
   */
  async function verifyAccess(client, fallbackUser) {
    if (!client) {
      return { allowed: false, isOwner: false, permissions: {}, email: '', displayName: '', reason: 'UNAUTHENTICATED', can: () => false };
    }
    let chk = null;
    let rpcMissing = false;
    try {
      const rpcRes = await client.rpc('verify_and_link_admin');
      if (!rpcRes.error && rpcRes.data && typeof rpcRes.data.allowed === 'boolean') {
        chk = rpcRes.data;
      } else if (rpcRes.error) {
        const errCode = rpcRes.error.code || '';
        const errMsg = String(rpcRes.error.message || '');
        rpcMissing = errCode === 'PGRST202' || errCode === '42883' || /Could not find the function|function .*verify_and_link_admin.* does not exist/i.test(errMsg);
      }
    } catch (_) {}

    if (!chk && rpcMissing && fallbackUser?.id) {
      try {
        const { data, error } = await client
          .from('admin_users')
          .select('user_id,email')
          .eq('user_id', fallbackUser.id)
          .maybeSingle();
        if (!error && data) {
          chk = { allowed: true, is_owner: false, permissions: {}, email: data.email || fallbackUser.email || '' };
        }
      } catch (_) {}
    }

    if (!chk || chk.allowed !== true) {
      return {
        allowed: false,
        isOwner: false,
        permissions: {},
        email: fallbackUser?.email || '',
        displayName: fallbackUser?.name || '',
        reason: chk?.reason || 'NOT_WHITELISTED',
        raw: chk,
        can: () => false
      };
    }

    const permissions = (chk.permissions && typeof chk.permissions === 'object') ? chk.permissions : {};
    const isOwner = chk.is_owner === true;
    const can = (perm) => {
      if (perm === null) return true;
      if (!perm) return false;
      if (isOwner) return true;
      if (Array.isArray(perm)) return perm.some((k) => permissions[k] === true);
      return permissions[perm] === true;
    };

    return {
      allowed: true,
      isOwner,
      permissions,
      email: chk.email || fallbackUser?.email || '',
      displayName: chk.display_name || fallbackUser?.name || chk.email || fallbackUser?.email || 'Organizer',
      reason: null,
      raw: chk,
      can
    };
  }

  /**
   * Render a crisp blocked screen and unhide the document body.
   */
  function showBlockedScreen({ appName, title, message, trustedHtml = false, ctaLabel = 'Back to Mission Control', ctaHref = '/admin/', hideClass = 'gdg-gate-hide' }) {
    document.documentElement.classList.remove(hideClass);
    document.getElementById('gdg-gate-style')?.remove();
    const safeMsg = trustedHtml ? String(message ?? '') : makeEsc(message);
    const paint = () => {
      document.title = `${title} · ${appName || 'GDG SRU'}`;
      document.body.innerHTML = `
        <main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#f8f9fa;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#202124">
          <div style="max-width:460px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:18px;padding:32px;box-shadow:0 12px 32px -18px rgba(32,33,36,.22);text-align:center">
            <div style="width:52px;height:52px;border-radius:14px;background:#fef3f2;color:#d93025;display:grid;place-items:center;margin:0 auto 16px">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
            </div>
            <h1 style="margin:0 0 8px;font-size:21px;font-weight:700;letter-spacing:-.02em">${makeEsc(title)}</h1>
            <p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:#5f6368">${safeMsg}</p>
            <a href="${makeEsc(ctaHref)}" style="display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:999px;background:#1a73e8;color:#fff;font-size:14px;font-weight:600;text-decoration:none">${makeEsc(ctaLabel)}</a>
          </div>
        </main>`;
    };
    if (document.body) paint();
    else document.addEventListener('DOMContentLoaded', paint, { once: true });
  }

  function installHideGuard(hideClass = 'gdg-gate-hide') {
    if (!document.getElementById('gdg-gate-style')) {
      const style = document.createElement('style');
      style.id = 'gdg-gate-style';
      style.textContent = `html.${hideClass} body { visibility: hidden !important; }`;
      document.documentElement.classList.add(hideClass);
      (document.head || document.documentElement).appendChild(style);
    }
    return () => {
      document.documentElement.classList.remove(hideClass);
      document.getElementById('gdg-gate-style')?.remove();
    };
  }

  /**
   * Batch signed-URL cache for private Supabase Storage buckets.
   */
  function createSigner(getClient, bucket, opts = {}) {
    const ttlSec = opts.ttlSec || DEFAULT_TTL_SEC;
    const cacheMs = opts.cacheMs || DEFAULT_CACHE_MS;
    const cache = new Map();

    async function signMany(paths) {
      const client = typeof getClient === 'function' ? await getClient() : getClient;
      if (!client) throw new Error('Supabase client not ready.');
      const clean = [...new Set((paths || []).map((p) => String(p || '').replace(/^\/+/, '')).filter(Boolean))];
      const out = {};
      const need = [];
      const now = Date.now();
      for (const p of clean) {
        const hit = cache.get(p);
        if (hit && hit.exp > now) out[p] = hit.url;
        else need.push(p);
      }
      for (let i = 0; i < need.length; i += 100) {
        const chunk = need.slice(i, i + 100);
        const { data, error } = await client.storage.from(bucket).createSignedUrls(chunk, ttlSec);
        if (error) throw error;
        for (const row of (data || [])) {
          if (row.path && row.signedUrl) {
            out[row.path] = row.signedUrl;
            cache.set(row.path, { url: row.signedUrl, exp: now + cacheMs });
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

    return { signMany, signUrl, clear: () => cache.clear() };
  }

  async function logAudit(client, tableName, action, recordId) {
    try {
      if (!client) return;
      await client.from('audit_logs').insert({
        action: String(action || 'view').slice(0, 40),
        table_name: String(tableName || 'studio').slice(0, 60),
        record_id: String(recordId || '').slice(0, 160)
      });
    } catch (_) { /* supplementary audit log */ }
  }

  async function fetchTeam(client) {
    if (!client) return [];
    const { data, error } = await client
      .from('public_team_list')
      .select('id,name,role,department,photo_url,social_links')
      .order('sort_order', { ascending: true })
      .limit(100);
    if (!error && Array.isArray(data)) {
      return data.map((m) => ({ ...m, full_name: m.name || '' }));
    }
    const fallback = await client
      .from('team_members')
      .select('id,name,role,department,photo_url,social_links')
      .order('sort_order', { ascending: true })
      .limit(100);
    return (fallback.data || []).map((m) => ({ ...m, full_name: m.name || '' }));
  }

  async function fetchEvents(client) {
    if (!client) return [];
    const { data, error } = await client
      .from('events')
      .select('id,title,slug,start_at,venue,event_mode,status,category,speakers')
      .order('start_at', { ascending: false })
      .limit(50);
    if (!error && Array.isArray(data)) return data;
    const pub = await client
      .from('public_event_list')
      .select('id,title,slug,start_at,venue,event_mode,category,speakers')
      .order('start_at', { ascending: false })
      .limit(50);
    return pub.data || [];
  }

  async function fetchEventAttendees(client, eventId) {
    if (!client || !eventId) return [];
    const r = await client
      .from('event_registrations')
      .select('attendee_name,checked_in_at,status')
      .eq('event_id', eventId)
      .not('checked_in_at', 'is', null)
      .neq('status', 'cancelled')
      .order('attendee_name', { ascending: true });
    if (!r.error && Array.isArray(r.data) && r.data.length) {
      return r.data.map((x) => String(x.attendee_name || '').trim()).filter(Boolean);
    }
    const r2 = await client
      .from('attendance_records')
      .select('attendee_name')
      .eq('event_id', eventId)
      .limit(500);
    if (!r2.error && Array.isArray(r2.data)) {
      return r2.data.map((x) => String(x.attendee_name || '').trim()).filter(Boolean);
    }
    return [];
  }

  window.GDGAuthCore = {
    initClient,
    verifyAccess,
    showBlockedScreen,
    installHideGuard,
    createSigner,
    logAudit,
    fetchTeam,
    fetchEvents,
    fetchEventAttendees
  };
})();
