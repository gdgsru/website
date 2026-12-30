/* Mission Control → Unified Design Studio Control Hub
 * Controls Pillar 2 (Branding Portal + ID Card Studio at /studio/) from Mission Control:
 *   - Live status for Brand Assets (`brand-portal-assets`) AND ID Cards (`public.id_cards`)
 *   - Global Studio Tool Toggles (saved to `site_settings.studio_tools`)
 *   - One-click Brand Kit (.zip) export & in-UI Official Asset Upload/Delete
 *   - Quick link to Access & Roles (`brand_portal`, `brand_portal_manage`, `id_studio`)
 * Note: Certificates stay exclusively in Mission Control's own Certificates tab.
 */
(() => {
  'use strict';
  const MC = window.MC;
  const sb = () => MC.sb;
  const { $, esc, icon, setWorkspace, toast, confirmDialog, audit, upsertSetting } = MC;

  const BUCKET = 'brand-portal-assets';
  const MANIFEST_PATH = 'manifests/brand-assets.json';
  const canBrand = () => (typeof MC.can === 'function' ? (MC.can('brand_portal') || MC.can('brand_portal_manage')) : !!MC.isOwner);
  const canManage = () => (typeof MC.can === 'function' ? MC.can('brand_portal_manage') : !!MC.isOwner);
  const canId = () => (typeof MC.can === 'function' ? MC.can('id_studio') : !!MC.isOwner);

  const TOOL_TOGGLES = [
    ['brand', 'Brand Guide'],
    ['library', 'Asset Library'],
    ['badges', 'Profile Badges'],
    ['templates', 'Templates'],
    ['naming', 'Naming Checker'],
    ['editor', 'Asset Editor'],
    ['poster', 'Poster Studio'],
    ['letterhead', 'Letterhead Studio'],
    ['signature', 'Email Signature'],
    ['id_cards', 'ID Card Studio']
  ];

  const CATEGORIES = [
    { id: 'logos', title: 'Logos', blurb: 'Horizontal is preferred. Use stacked when space is tight.' },
    { id: 'sru-lockups', title: 'SRU Co-branded Lockups', blurb: 'Official SR University + GDG on Campus lockups.' },
    { id: 'partner-logos', title: 'Sponsor & Partner Logos', blurb: 'Approved partner marks for co-hosted events.' },
    { id: 'event-recaps', title: 'Event Recap Kits', blurb: 'Post-event highlight photos and graphics.' },
    { id: 'slide-decks', title: 'Slide Decks', blurb: 'Master speaker and workshop decks.' },
    { id: 'print-files', title: 'Print & Swag Files', blurb: 'Standees, lanyards, stickers, and print artwork.' },
    { id: 'landing-headers', title: 'Landing page headers', blurb: 'Hero image for chapter landing pages.' },
    { id: 'bevy-headers', title: 'Bevy headers', blurb: 'Header for community platform chapter page.' },
    { id: 'web-banners', title: 'Website banners', blurb: 'Website banners in three widths.' },
    { id: 'blog-images', title: 'Blog post images', blurb: 'Illustrated covers for blog posts.' },
    { id: 'email-headers', title: 'Email headers', blurb: 'Header images for newsletters.' },
    { id: 'badges', title: 'Developer profile badges', blurb: 'Member, speaker and organizer badges.' },
    { id: 'documents', title: 'Documents', blurb: 'Email signature template and official docs.' }
  ];

  const SRU_COLORS_CSS = `:root {
  --gdg-blue-500: #4285F4; --gdg-green-500: #34A853; --gdg-yellow-600: #F9AB00; --gdg-red-500: #EA4335;
  --gdg-halftone-blue: #57CAFF; --gdg-halftone-green: #5CDB6D; --gdg-halftone-yellow: #FFD427; --gdg-halftone-red: #FF7DAF;
  --gdg-pastel-blue: #C3ECF6; --gdg-pastel-green: #CCF6C5; --gdg-pastel-yellow: #FFE7A5; --gdg-pastel-red: #F8D8D8;
  --gdg-off-white: #F0F0F0; --gdg-black-02: #1E1E1E;
}
`;

  function loadJSZip() {
    return new Promise((resolve, reject) => {
      if (window.JSZip) return resolve(window.JSZip);
      const s = document.createElement('script');
      s.src = '/brand-portal/vendor/jszip.min.js';
      s.onload = () => resolve(window.JSZip);
      s.onerror = () => reject(new Error('Could not load ZIP library.'));
      document.head.appendChild(s);
    });
  }

  async function fetchManifest() {
    const { data, error } = await sb().storage.from(BUCKET).createSignedUrl(MANIFEST_PATH, 120);
    if (error || !data?.signedUrl) return { ok: false, reason: error?.message || 'Private bucket not initialized yet.' };
    const r = await fetch(data.signedUrl, { cache: 'no-store' });
    if (!r.ok) return { ok: false, reason: `HTTP ${r.status}` };
    return { ok: true, manifest: await r.json() };
  }

  async function saveManifest(items) {
    const order = Object.fromEntries(CATEGORIES.map((c, i) => [c.id, i]));
    const sorted = [...items].sort((a, b) => (order[a.category] ?? 99) - (order[b.category] ?? 99) || String(a.path || '').localeCompare(String(b.path || '')));
    const categories = CATEGORIES.map((c) => ({ id: c.id, title: c.title, blurb: c.blurb, count: sorted.filter((i) => i.category === c.id).length })).filter((c) => c.count > 0);
    const { error } = await sb().storage.from(BUCKET).upload(MANIFEST_PATH, new Blob([JSON.stringify({ categories, items: sorted }, null, 2)], { type: 'application/json' }), { upsert: true, contentType: 'application/json' });
    if (error) throw error;
    return { categories, items: sorted };
  }

  async function renderStudioHub() {
    if (!canBrand() && !canId()) {
      setWorkspace('Design Studio', `
        <div class="mc-sync-banner" style="background:rgba(234,67,53,0.1);border:1px solid rgba(234,67,53,0.35);border-radius:12px;padding:18px 20px">
          <b>Studio access restricted</b>
          <p class="muted small" style="margin:6px 0 0">Ask a chapter Owner to enable <b>Brand Asset Portal</b> or <b>ID Card Portal</b> under <b>Access &amp; Roles</b>.</p>
        </div>`);
      return;
    }

    const headerActions = `
      ${MC.isOwner ? `<a class="button-outline" href="#/access">${icon('key')}Access &amp; Roles</a>` : ''}
      ${canBrand() ? `<button type="button" class="button-outline" id="mc-st-kit">Brand Kit (.zip)</button>` : ''}
      <a class="button" href="/studio/">Open Design Studio →</a>
    `;

    let toggles = {};
    let togglesLoadErr = null;
    try {
      const { data, error } = await sb().from('site_settings').select('value').eq('key', 'studio_tools').maybeSingle();
      if (error) togglesLoadErr = error;
      else if (data && data.value && typeof data.value === 'object') toggles = data.value;
    } catch (err) { togglesLoadErr = err; }

    const togglesHtml = (MC.isOwner || MC.can?.('settings') || canManage()) ? (togglesLoadErr ? `
      <div class="admin-panel" style="margin-top:16px">
        <h2 style="margin:0 0 6px;font-size:15.5px">Studio Tool Visibility</h2>
        <div class="msg err" role="alert">Could not load studio tool settings. Toggles are disabled to prevent overwriting live settings.</div>
      </div>` : `
      <div class="admin-panel" style="margin-top:16px">
        <h2 style="margin:0 0 6px;font-size:15.5px">Studio Tool Visibility</h2>
        <p class="muted small" style="margin:0 0 12px">Turn individual tools on or off globally inside <code>/studio/</code>. Official Certificates remain exclusively in Mission Control's <a href="#/certificates">Certificates</a> tab.</p>
        <form id="mc-st-toggles" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:8px">
          ${TOOL_TOGGLES.map(([k, lbl]) => `<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--line,#e2e8f0);border-radius:10px;font-size:13px;cursor:pointer"><input type="checkbox" name="${k}"${toggles[k] !== false ? ' checked' : ''}><span>${esc(lbl)}</span></label>`).join('')}
          <div style="grid-column:1 / -1;margin-top:6px"><button type="submit">Save Studio Toggles</button></div>
        </form>
      </div>`) : '';

    const uploadHtml = canManage() ? `
      <div class="admin-panel" style="margin-top:16px">
        <h2 style="margin:0 0 6px;font-size:15.5px">Upload &amp; Manage Official Brand Assets</h2>
        <p class="muted small" style="margin:0 0 12px">Upload SRU lockups, sponsor logos, slide decks, print files, or recap kits directly to private storage.</p>
        <form id="mc-st-up" class="admin-form">
          <label>Category<select name="category">${CATEGORIES.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}</select></label>
          <label>Display Label<input type="text" name="label" placeholder="e.g. SRU Horizontal Lockup" required></label>
          <label>Tags (optional)<input type="text" name="tags" placeholder="sru, print, sponsor"></label>
          <label>File<input type="file" name="file" accept="image/*,.svg,.pdf,.docx,.pptx,.zip" required></label>
          <div class="full"><button type="submit" id="mc-st-up-btn">Upload Asset</button><span id="mc-st-up-msg" class="muted small" style="margin-left:10px"></span></div>
        </form>
        <div id="mc-st-mgr" style="margin-top:14px"></div>
      </div>` : '';

    setWorkspace('Design Studio', `
      <p class="mc-lead">Central control plane for <b>GDG SRU Studio</b> (<code>/studio/</code>) — combining Branding Assets, Editable Templates, Poster/Letterhead Studios, and CR80 ID Cards under one shared login.</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;margin-bottom:16px">
        <div class="admin-panel" style="margin:0;padding:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>Brand Assets</b><span id="mc-st-bp-pill" class="tag blue">Checking…</span></div>
          <p class="muted small" id="mc-st-bp-info" style="margin:0 0 10px">Private bucket <code>brand-portal-assets</code></p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${canBrand() ? `<a class="button-outline" style="padding:6px 12px;font-size:12.5px" href="/brand-portal/library.html">Library</a>
            <a class="button-outline" style="padding:6px 12px;font-size:12.5px" href="/brand-portal/editor.html">Asset Editor</a>
            <a class="button-outline" style="padding:6px 12px;font-size:12.5px" href="/brand-portal/letterhead.html">Letterhead</a>` : '<span class="muted small">Locked by Access &amp; Roles</span>'}
          </div>
        </div>
        <div class="admin-panel" style="margin:0;padding:16px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><b>ID Card Studio</b><span id="mc-st-id-pill" class="tag blue">Checking…</span></div>
          <p class="muted small" id="mc-st-id-info" style="margin:0 0 10px">Private table <code>public.id_cards</code></p>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${canId() ? `<a class="button-outline" style="padding:6px 12px;font-size:12.5px" href="/id-portal/">Open ID Card Studio →</a>` : '<span class="muted small">Locked by Access &amp; Roles</span>'}
          </div>
        </div>
      </div>
      ${togglesHtml}
      ${uploadHtml}
    `, headerActions);

    // Save global Studio tool toggles
    $('#mc-st-toggles')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const next = {};
      TOOL_TOGGLES.forEach(([k]) => { next[k] = !!e.target.elements[k]?.checked; });
      const r = await upsertSetting('studio_tools', next);
      if (r.error) return toast(r.error.message);
      await audit('update', 'site_settings', 'studio_tools');
      toast('Saved Studio tool visibility.', true);
    });

    // Load live Brand Assets status
    let currentManifest = { categories: [], items: [] };
    if (canBrand()) {
      const st = await fetchManifest();
      const pill = $('#mc-st-bp-pill'), info = $('#mc-st-bp-info');
      if (st.ok) {
        currentManifest = st.manifest;
        if (pill) { pill.textContent = 'Connected'; pill.className = 'tag green'; }
        if (info) info.innerHTML = `<b>${(currentManifest.items || []).length}</b> official files across <b>${(currentManifest.categories || []).length}</b> categories.`;
      } else {
        if (pill) { pill.textContent = 'Setup needed'; pill.className = 'tag'; }
        if (info) info.textContent = st.reason;
      }
    } else {
      const pill = $('#mc-st-bp-pill'); if (pill) pill.textContent = 'Restricted';
    }

    // Load live ID Cards status
    if (canId()) {
      const pill = $('#mc-st-id-pill'), info = $('#mc-st-id-info');
      try {
        const { count, error } = await sb().from('id_cards').select('id', { count: 'exact', head: true });
        if (error) throw error;
        if (pill) { pill.textContent = 'Connected'; pill.className = 'tag green'; }
        if (info) info.innerHTML = `<b>${count || 0}</b> member ID card${count === 1 ? '' : 's'} in private storage.`;
      } catch (err) {
        if (pill) { pill.textContent = 'Run SQL'; pill.className = 'tag'; }
        if (info) info.innerHTML = `Run <code>20261228150000_id_card_portal.sql</code> to enable.`;
      }
    } else {
      const pill = $('#mc-st-id-pill'); if (pill) pill.textContent = 'Restricted';
    }

    // Brand Kit ZIP
    $('#mc-st-kit')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      const items = (currentManifest.items || []).filter((i) => ['logos', 'sru-lockups'].includes(i.category));
      if (!items.length) return toast('No logos found in private storage yet.');
      const orig = btn.textContent; btn.disabled = true; btn.textContent = 'Building…';
      try {
        const JSZip = await loadJSZip();
        const zip = new JSZip();
        zip.file('gdg-sru-colors.css', SRU_COLORS_CSS);
        const { data: signed, error: signErr } = await sb().storage.from(BUCKET).createSignedUrls(items.map((i) => i.storagePath), 300);
        if (signErr) throw signErr;
        const map = Object.fromEntries((signed || []).map((r) => [r.path, r.signedUrl]));
        let added = 0;
        await Promise.all(items.map(async (it) => {
          const u = map[it.storagePath]; if (!u) return;
          const resp = await fetch(u); if (resp.ok) { zip.file(`logos/${it.fileName}`, await resp.blob()); added++; }
        }));
        if (!added) throw new Error('Could not download any logo files from private storage.');
        const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
        const a = document.createElement('a'); a.href = url; a.download = 'gdg-sru-brand-kit.zip';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        await audit('download_brand_kit', 'brand_portal', `${items.length} logos`);
        toast('Downloaded gdg-sru-brand-kit.zip', true);
      } catch (err) { toast(err?.message || 'Could not build ZIP.'); }
      finally { btn.disabled = false; btn.textContent = orig; }
    });

    // Manage Official Assets
    const renderMgr = () => {
      const host = $('#mc-st-mgr'); if (!host) return;
      const sorted = [...(currentManifest.items || [])].sort((a, b) => (b.uploaded_at || '').localeCompare(a.uploaded_at || '')).slice(0, 15);
      host.innerHTML = sorted.map((it) => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 10px;border:1px solid var(--line,#e2e8f0);border-radius:10px;margin-top:6px;font-size:12.5px">
          <div style="min-width:0"><b>${esc(it.label || it.fileName)}</b><div class="muted small">${esc(it.category)} · ${esc(it.fileName)}</div></div>
          <button type="button" class="button-outline" style="color:#c5221f;padding:4px 9px;font-size:12px" data-st-del="${esc(it.id)}">Delete</button>
        </div>`).join('');
      host.querySelectorAll('[data-st-del]').forEach((b) => {
        b.onclick = async () => {
          const it = (currentManifest.items || []).find((x) => x.id === b.dataset.stDel); if (!it) return;
          if (!await confirmDialog({ title: `Delete "${it.label || it.fileName}"?`, body: 'Removes it from private storage.', confirm: 'Delete', danger: true })) return;
          const { error: rmErr } = await sb().storage.from(BUCKET).remove([it.storagePath]);
          if (rmErr) return toast('Could not delete file from storage: ' + (rmErr.message || 'error'));
          currentManifest = await saveManifest((currentManifest.items || []).filter((x) => x.id !== it.id));
          await audit('delete', 'brand_portal_assets', it.storagePath);
          toast('Deleted asset.', true);
          renderMgr();
        };
      });
    };
    if (canManage()) {
      renderMgr();
      $('#mc-st-up')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target, file = f.elements.file.files?.[0]; if (!file) return;
        const btn = $('#mc-st-up-btn'), msg = $('#mc-st-up-msg');
        btn.disabled = true; msg.textContent = 'Uploading…';
        try {
          const cat = f.elements.category.value, label = f.elements.label.value.trim();
          const tags = f.elements.tags.value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
          const safe = file.name.replace(/[^a-zA-Z0-9._-]+/g, '-');
          const fname = `${Date.now()}-${safe}`, rel = `${cat}/${fname}`, storagePath = `assets/brand/${rel}`;
          const { error } = await sb().storage.from(BUCKET).upload(storagePath, file, { upsert: false, contentType: file.type || 'application/octet-stream' });
          if (error) throw error;
          const ext = (file.name.split('.').pop() || '').toLowerCase();
          try {
            currentManifest = await saveManifest([...(currentManifest.items || []), {
              id: `mc-${Date.now()}`, category: cat, storagePath, path: rel, fileName: fname, ext, bytes: file.size,
              kind: ['jpg', 'jpeg', 'png', 'svg', 'gif', 'webp'].includes(ext) ? 'image' : 'document',
              label, tags, uploaded_at: new Date().toISOString()
            }]);
          } catch (manifestErr) {
            await sb().storage.from(BUCKET).remove([storagePath]).catch(() => {});
            throw manifestErr;
          }
          await audit('upload', 'brand_portal_assets', storagePath);
          f.reset(); msg.textContent = 'Uploaded!'; toast('Uploaded to private storage.', true); renderMgr();
        } catch (err) { msg.textContent = ''; toast(err?.message || 'Upload failed.'); }
        finally { btn.disabled = false; }
      });
    }
  }

  MC.pages.studio = renderStudioHub;
  MC.pages['brand-portal'] = renderStudioHub;
  MC.pages['id-portal'] = renderStudioHub;
})();
