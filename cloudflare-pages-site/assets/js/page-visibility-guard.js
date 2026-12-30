/* Lightweight Page Visibility guard for standalone public pages (member-badge, members)
 * Reads site_settings.page_visibility directly via public_site_settings. */
(function () {
  'use strict';
  const script = document.currentScript;
  const pageKey = (script && script.dataset && script.dataset.pageKey) || '';
  if (!pageKey) return;

  const check = async () => {
    const url = window.SUPABASE_URL;
    const key = window.SUPABASE_ANON_KEY;
    if (!url || !key) return;
    try {
      const headers = { apikey: key };
      if (/^eyJ/.test(key)) headers.Authorization = `Bearer ${key}`;
      const r = await fetch(`${url}/rest/v1/public_site_settings?select=value&key=eq.page_visibility&limit=1`, { headers });
      if (!r.ok) return;
      const rows = await r.json();
      let raw = rows && rows[0] ? rows[0].value : null;
      if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch { raw = null; } }
      if (!raw || typeof raw.pages !== 'object' || raw.pages[pageKey] !== false) return;
      const msg = (typeof raw.message === 'string' && raw.message.trim()) ||
        'This page is currently turned off by the chapter team. Check back soon or return home.';
      let robots = document.querySelector('meta[name="robots"]');
      if (!robots) { robots = document.createElement('meta'); robots.name = 'robots'; document.head.appendChild(robots); }
      robots.setAttribute('content', 'noindex,nofollow');
      document.body.innerHTML = `<main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:#f8fafc;font-family:Inter,system-ui,sans-serif">
        <section style="max-width:520px;width:100%;padding:36px 28px;border:1px solid #e2e8f0;border-radius:16px;background:#fff;color:#0f172a;text-align:center;box-shadow:0 8px 28px rgba(15,23,42,.06)">
          <div style="display:inline-block;padding:4px 12px;border-radius:999px;background:#fef7e0;color:#b06000;font-size:12px;font-weight:700;margin-bottom:14px">Temporarily Unavailable</div>
          <h1 style="margin:0 0 10px;font-size:24px;font-weight:700">Page not currently public</h1>
          <p style="margin:0 0 22px;font-size:14.5px;line-height:1.55;color:#475569"></p>
          <a href="/" style="display:inline-flex;align-items:center;gap:6px;padding:10px 20px;border-radius:999px;background:#1a73e8;color:#fff;font-size:14px;font-weight:600;text-decoration:none">← Back to Home</a>
        </section>
      </main>`;
      const p = document.body.querySelector('p');
      if (p) p.textContent = msg;
    } catch (_) {}
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check, { once: true });
  else check();
})();
