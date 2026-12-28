/* Mission Control → Brand Asset Portal (Gated by `brand_portal` permission)
 * Opens the private Brand Guide, Asset Library, Templates, Editor, Poster Studio,
 * Certificate Studio, Letterhead Studio, Signature Generator & Naming Checker.
 * Actual files live in the PRIVATE Supabase Storage bucket `brand-portal-assets`
 * (RLS policy: `public.has_perm('brand_portal')`).
 * ID Card Studio is kept completely separate and NOT included here.
 */
(() => {
  'use strict';
  const MC = window.MC;
  const sb = () => MC.sb;
  const { $, esc, icon, setWorkspace } = MC;
  const canBrandPortal = () => (typeof MC.can === 'function' ? MC.can('brand_portal') : !!MC.isOwner);

  const TOOLS = [
    ['Brand Guide', 'Naming rules, typography & copyable color swatches', '/brand-portal/brand.html', 'Palette'],
    ['Asset Library', 'Logos, banners, headers & docs with filtered ZIP export', '/brand-portal/library.html', 'Assets'],
    ['Profile Badges', 'Member, speaker & organizer badges (PNG/SVG)', '/brand-portal/badges.html', 'Badges'],
    ['Templates', 'Social, signage, swag & slide previews + Drive links', '/brand-portal/templates.html', 'Templates'],
    ['Asset Editor', 'Customize text, colors & overlays on any brand asset', '/brand-portal/editor.html', 'Editor'],
    ['Poster Studio', 'Team reveal carousels (PNG / JPG / ZIP / PDF)', '/brand-portal/poster.html', 'Studio'],
    ['Certificate Studio', 'Batch participation certificates to ZIP of PDFs', '/brand-portal/certificate.html', 'Studio'],
    ['Letterhead Studio', 'Official A4 letterhead with signatures & PDF export', '/brand-portal/letterhead.html', 'Studio'],
    ['Email Signature', 'Ready-to-paste Gmail & Outlook signature builder', '/brand-portal/signature.html', 'Tool'],
    ['Naming & Messaging', 'Correct chapter names, titles & copy checker', '/brand-portal/naming.html', 'Tool']
  ];

  async function checkBucketStatus() {
    try {
      const { data, error } = await sb().storage
        .from('brand-portal-assets')
        .createSignedUrl('manifests/brand-assets.json', 60);
      if (error || !data?.signedUrl) {
        return { ready: false, reason: error?.message || 'Private bucket or manifest not uploaded yet.' };
      }
      return { ready: true };
    } catch (err) {
      return { ready: false, reason: err?.message || 'Could not reach private Storage bucket.' };
    }
  }

  async function renderBrandPortal() {
    if (!canBrandPortal()) {
      setWorkspace('Brand Portal', `
        <div class="mc-sync-banner" style="background:rgba(234,67,53,0.1);border:1px solid rgba(234,67,53,0.35);border-radius:12px;padding:18px 20px">
          <b>Access restricted</b>
          <p class="muted small" style="margin:6px 0 0">Ask a chapter Owner to enable the <b>Brand Asset Portal</b> checkbox for your account under <b>Access &amp; Roles</b>.</p>
        </div>
      `);
      return;
    }

    const headerActions = `
      ${MC.isOwner ? `<a class="button-outline" href="#/access">${icon('key')}Manage access</a>` : ''}
      <a class="button" href="/brand-portal/" target="_blank" rel="noopener">${icon('arrow')}Open full portal</a>
    `;

    const cardsHtml = TOOLS.map(([title, desc, href, tag]) => `
      <a href="${href}" target="_blank" rel="noopener" style="display:flex;flex-direction:column;gap:8px;padding:16px;border-radius:14px;border:1px solid var(--line, #e2e8f0);background:var(--surface, #fff);text-decoration:none;color:inherit;transition:border-color .15s ease,transform .15s ease">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <b style="font-size:14.5px;color:var(--ink, #111827)">${esc(title)}</b>
          <span class="tag blue" style="font-size:10.5px">${esc(tag)}</span>
        </div>
        <span class="muted small" style="line-height:1.45">${esc(desc)}</span>
      </a>
    `).join('');

    setWorkspace('Brand Portal', `
      <p class="mc-lead">Private brand guidelines, asset library, templates, and design studios. Restricted exclusively to Owners and organizers with the <b>Brand Asset Portal</b> checkbox enabled in <b>Access &amp; Roles</b>.</p>
      <div id="mc-bp-status" style="margin-bottom:16px"></div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:20px">
        ${cardsHtml}
      </div>
      <div class="admin-panel" style="padding:14px 16px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div>
            <b>Embedded Workspace</b>
            <p class="muted small" style="margin:2px 0 0">Preview the Brand Portal inside Mission Control (shares your current sign-in session).</p>
          </div>
          <button type="button" class="button-outline" id="mc-bp-toggle-embed">Show embedded portal</button>
        </div>
        <div id="mc-bp-embed-host" hidden style="margin-top:14px;border:1px solid var(--line, #e2e8f0);border-radius:12px;overflow:hidden;background:#f8f9fa">
          <iframe title="GDG SRU Brand Asset Portal" data-src="/brand-portal/" style="width:100%;height:72vh;min-height:560px;border:0;display:block"></iframe>
        </div>
      </div>
      <p class="muted small" style="margin-top:14px">Note: The <b>ID Card Studio</b> is intentionally kept separate from this portal and is not uploaded or linked here.</p>
    `, headerActions);

    const statusEl = $('#mc-bp-status');
    const st = await checkBucketStatus();
    if (statusEl) {
      if (st.ready) {
        statusEl.innerHTML = `<div style="background:rgba(52,168,83,0.1);border:1px solid rgba(52,168,83,0.35);border-radius:12px;padding:10px 14px;font-size:13px;line-height:1.45">
          <b>Private storage connected</b> — Brand assets and manifests are served via short-lived signed URLs from <code>brand-portal-assets</code>.
        </div>`;
      } else {
        statusEl.innerHTML = `<div style="background:rgba(251,188,4,0.12);border:1px solid rgba(251,188,4,0.45);border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.5">
          <b>One-time setup required for private assets</b><br>
          1. Run <code>supabase/migrations/20261228120000_brand_portal_private_bucket.sql</code> in Supabase SQL Editor.<br>
          2. Run <code>python scripts/upload-brand-portal-assets.py</code> with <code>SUPABASE_URL</code> &amp; <code>SUPABASE_SERVICE_ROLE_KEY</code> set.<br>
          <span class="muted small">Check detail: ${esc(st.reason)}</span>
        </div>`;
      }
    }

    $('#mc-bp-toggle-embed')?.addEventListener('click', (e) => {
      const host = $('#mc-bp-embed-host');
      const iframe = host?.querySelector('iframe');
      if (!host || !iframe) return;
      const show = host.hidden;
      host.hidden = !show;
      if (show && !iframe.getAttribute('src')) iframe.src = iframe.dataset.src;
      e.currentTarget.textContent = show ? 'Hide embedded portal' : 'Show embedded portal';
    });
  }

  MC.pages['brand-portal'] = renderBrandPortal;
})();
