/* GDG SRU · Separate ID Card Portal — Strict Auth Gate (`id_studio` permission)
 * Completely independent from `brand_portal`.
 * Reuses Mission Control's Auth0 (`mc_auth0_session`) or Supabase Auth session.
 */
(function () {
  'use strict';

  const BUCKET = 'id-card-assets';
  const TTL_SEC = 3600;
  const CACHE_MS = 50 * 60 * 1000;
  const urlCache = new Map();

  const hideStyle = document.createElement('style');
  hideStyle.id = 'idp-gate-hide';
  hideStyle.textContent = 'html.idp-checking body { visibility: hidden !important; }';
  document.documentElement.classList.add('idp-checking');
  (document.head || document.documentElement).appendChild(hideStyle);

  function showBlocked(title, message, showSignIn) {
    document.documentElement.classList.remove('idp-checking');
    document.getElementById('idp-gate-hide')?.remove();
    const paint = () => {
      document.title = `${title} · GDG SRU ID Card Portal`;
      document.body.innerHTML = `
        <main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#f8f9fa;font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#202124">
          <div style="max-width:460px;width:100%;background:#fff;border:1px solid #dadce0;border-radius:18px;padding:32px;box-shadow:0 12px 32px -18px rgba(32,33,36,.22);text-align:center">
            <div style="width:52px;height:52px;border-radius:14px;background:#fef3f2;color:#d93025;display:grid;place-items:center;margin:0 auto 16px">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>
            </div>
            <h1 style="margin:0 0 8px;font-size:21px;font-weight:700;letter-spacing:-.02em">${title}</h1>
            <p style="margin:0 0 22px;font-size:14px;line-height:1.55;color:#5f6368">${message}</p>
            <a href="/admin/" style="display:inline-flex;align-items:center;justify-content:center;padding:10px 18px;border-radius:999px;background:#1a73e8;color:#fff;font-size:14px;font-weight:600;text-decoration:none">${showSignIn ? 'Sign in via Mission Control' : 'Back to Mission Control'}</a>
          </div>
        </main>`;
    };
    if (document.body) paint();
    else document.addEventListener('DOMContentLoaded', paint, { once: true });
  }

  function reveal() {
    document.documentElement.classList.remove('idp-checking');
    document.getElementById('idp-gate-hide')?.remove();
  }

  let sb = null;
  async function initClient() {
    if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY || !window.supabase?.createClient) {
      throw new Error('Supabase configuration is missing.');
    }
    const auth0Token = window.MCAuth0?.getToken?.();
    if (auth0Token) {
      sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
        accessToken: async () => window.MCAuth0.getToken()
      });
      return { email: window.MCAuth0.getUser?.()?.email || '', name: window.MCAuth0.getUser?.()?.name || '' };
    }
    const sbBase = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
    const { data } = await sbBase.auth.getSession();
    if (data?.session?.user) {
      sb = sbBase;
      return { email: data.session.user.email || '', name: data.session.user.user_metadata?.full_name || '' };
    }
    return null;
  }

  async function signMany(paths) {
    await ready;
    const clean = [...new Set((paths || []).map((p) => String(p || '').replace(/^\/+/, '')).filter(Boolean))];
    const out = {}, need = [], now = Date.now();
    for (const p of clean) {
      const c = urlCache.get(p);
      if (c && c.exp > now) out[p] = c.url;
      else need.push(p);
    }
    for (let i = 0; i < need.length; i += 100) {
      const { data, error } = await sb.storage.from(BUCKET).createSignedUrls(need.slice(i, i + 100), TTL_SEC);
      if (error) continue;
      for (const row of (data || [])) {
        if (row.path && row.signedUrl) {
          out[row.path] = row.signedUrl;
          urlCache.set(row.path, { url: row.signedUrl, exp: now + CACHE_MS });
        }
      }
    }
    return out;
  }

  async function logAction(action, record) {
    try {
      await ready;
      await sb.from('audit_logs').insert({
        action: String(action || 'view').slice(0, 40),
        table_name: 'id_cards',
        record_id: String(record || '').slice(0, 160)
      });
    } catch (_) {}
  }

  const ready = (async () => {
    try {
      const user = await initClient();
      if (!user) {
        showBlocked('Sign in required', 'The GDG SRU ID Card Portal is private. Sign in through Mission Control first.', true);
        throw new Error('UNAUTHENTICATED');
      }
      const { data: chk, error } = await sb.rpc('verify_and_link_admin');
      if (error || !chk || chk.allowed !== true) {
        showBlocked('Access restricted', 'Your account is not authorized for the ID Card Portal. Ask a chapter Owner to grant access in Mission Control → Access & Roles.', false);
        throw new Error('FORBIDDEN');
      }
      const perms = (chk.permissions && typeof chk.permissions === 'object') ? chk.permissions : {};
      const isOwner = chk.is_owner === true || (chk.is_owner !== false && Object.keys(perms).length === 0);
      if (!isOwner && perms.id_studio !== true) {
        showBlocked('ID Card Portal locked', 'Enable the <b>ID Card Portal</b> checkbox for your account under <b>Mission Control → Access & Roles</b>.', false);
        throw new Error('NO_ID_STUDIO_PERM');
      }
      api.user = { email: chk.email || user.email || '', name: chk.display_name || user.name || 'Organizer', isOwner };
      reveal();
      return api.user;
    } catch (err) {
      if (!['UNAUTHENTICATED', 'FORBIDDEN', 'NO_ID_STUDIO_PERM'].includes(err?.message)) {
        showBlocked('Could not verify access', String(err?.message || 'Please reopen from Mission Control.'), true);
      }
      throw err;
    }
  })();
  ready.catch(() => {});

  const api = {
    bucket: BUCKET,
    ready,
    user: null,
    getClient: () => sb,
    signMany,
    logAction
  };
  window.GDGIdPortal = api;
})();
