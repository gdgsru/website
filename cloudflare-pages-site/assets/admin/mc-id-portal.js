/* Mission Control → Separate ID Card Portal (Gated by `id_studio` permission)
 * Strictly separate from the Brand Asset Portal (`brand_portal`).
 * Uses `public.id_cards` table + private `id-card-assets` Storage bucket.
 */
(() => {
  'use strict';
  const MC = window.MC;
  const sb = () => MC.sb;
  const { $, esc, icon, setWorkspace } = MC;
  const canIdStudio = () => (typeof MC.can === 'function' ? MC.can('id_studio') : !!MC.isOwner);

  async function renderIdPortal() {
    if (!canIdStudio()) {
      setWorkspace('ID Card Portal', `
        <div class="mc-sync-banner" style="background:rgba(234,67,53,0.1);border:1px solid rgba(234,67,53,0.35);border-radius:12px;padding:18px 20px">
          <b>Access restricted</b>
          <p class="muted small" style="margin:6px 0 0">Ask a chapter Owner to enable the <b>ID Card Portal</b> checkbox for your account under <b>Access &amp; Roles</b>.</p>
        </div>
      `);
      return;
    }

    const headerActions = `
      ${MC.isOwner ? `<a class="button-outline" href="#/access">${icon('key')}Manage access</a>` : ''}
      <a class="button" href="/id-portal/">Open ID Card Portal →</a>
    `;

    setWorkspace('ID Card Portal', `
      <p class="mc-lead">Separate private studio for official <b>GDG on Campus SR University</b> CR80 member ID cards, private member photos, QR codes, and print PDFs. Strictly gated by the <b>ID Card Portal</b> checkbox in <b>Access &amp; Roles</b> (independent from Brand Portal).</p>
      <div id="mc-idp-status" style="margin-bottom:16px"></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin-bottom:18px">
        <a href="/id-portal/" style="display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:14px;border:1px solid var(--line,#e2e8f0);background:var(--surface,#fff);text-decoration:none;color:inherit">
          <b style="font-size:14.5px">Card Gallery &amp; Editor</b>
          <span class="muted small">Create, edit, duplicate &amp; search all member ID cards</span>
        </a>
        <a href="/id-portal/" style="display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:14px;border:1px solid var(--line,#e2e8f0);background:var(--surface,#fff);text-decoration:none;color:inherit">
          <b style="font-size:14.5px">5 Official Themes</b>
          <span class="muted small">GDG on Campus, Google, Classic, Minimal &amp; Terminal</span>
        </a>
        <a href="/id-portal/" style="display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:14px;border:1px solid var(--line,#e2e8f0);background:var(--surface,#fff);text-decoration:none;color:inherit">
          <b style="font-size:14.5px">Print PNG / PDF / ZIP</b>
          <span class="muted small">CR80 54×86mm front/back PDFs &amp; bulk ZIP export</span>
        </a>
      </div>
      <div class="admin-panel" style="padding:14px 16px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <b>Embedded ID Studio</b>
            <p class="muted small" style="margin:2px 0 0">Open the ID Card Portal right inside Mission Control (shares your Auth0 sign-in).</p>
          </div>
          <button type="button" class="button-outline" id="mc-idp-toggle-embed">Show embedded studio</button>
        </div>
        <div id="mc-idp-embed-host" hidden style="margin-top:14px;border:1px solid var(--line,#e2e8f0);border-radius:12px;overflow:hidden;background:#f4f6f9">
          <iframe title="GDG SRU ID Card Portal" data-src="/id-portal/" style="width:100%;height:74vh;min-height:580px;border:0;display:block"></iframe>
        </div>
      </div>
    `, headerActions);

    const statusEl = $('#mc-idp-status');
    try {
      const { count, error } = await sb().from('id_cards').select('id', { count: 'exact', head: true });
      if (error) throw error;
      if (statusEl) {
        statusEl.innerHTML = `<div style="background:rgba(52,168,83,0.1);border:1px solid rgba(52,168,83,0.35);border-radius:12px;padding:10px 14px;font-size:13px">
          <b>Private ID Card Portal connected</b> — <b>${count || 0}</b> card${count === 1 ? '' : 's'} stored in <code>public.id_cards</code> + private bucket <code>id-card-assets</code>.
        </div>`;
      }
    } catch (err) {
      if (statusEl) {
        statusEl.innerHTML = `<div style="background:rgba(251,188,4,0.12);border:1px solid rgba(251,188,4,0.45);border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.5">
          <b>One-time setup required for ID Card Portal</b><br>
          1. Run <code>supabase/migrations/20261228150000_id_card_portal.sql</code> in Supabase SQL Editor.<br>
          2. <i>(Optional)</i> Import existing offline cards from the zip with <code>python scripts/import-id-cards.py</code>.<br>
          <span class="muted small">Check detail: ${esc(err?.message || 'table not created yet')}</span>
        </div>`;
      }
    }

    $('#mc-idp-toggle-embed')?.addEventListener('click', (e) => {
      const host = $('#mc-idp-embed-host');
      const iframe = host?.querySelector('iframe');
      if (!host || !iframe) return;
      const show = host.hidden;
      host.hidden = !show;
      if (show && !iframe.getAttribute('src')) iframe.src = iframe.dataset.src;
      e.currentTarget.textContent = show ? 'Hide embedded studio' : 'Show embedded studio';
    });
  }

  MC.pages['id-portal'] = renderIdPortal;
})();
