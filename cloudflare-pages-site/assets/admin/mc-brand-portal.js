/* Mission Control → Brand Asset Portal (Gated by `brand_portal` / `brand_portal_manage`)
 * - Quick search across private assets & templates
 * - One-click Full SRU Brand Kit (.zip) export (logos + CSS tokens + quick guide)
 * - In-UI Upload, Tag & Delete official assets (Owners & `brand_portal_manage` only)
 * - Direct launcher cards for all 10 tools (same tab so Auth0 sessionStorage stays intact)
 * - ID Card Studio is intentionally kept separate and NOT included here.
 */
(() => {
  'use strict';
  const MC = window.MC;
  const sb = () => MC.sb;
  const { $, esc, icon, setWorkspace, toast, confirmDialog, audit } = MC;

  const BUCKET = 'brand-portal-assets';
  const MANIFEST_PATH = 'manifests/brand-assets.json';
  const canView = () => (typeof MC.can === 'function' ? (MC.can('brand_portal') || MC.can('brand_portal_manage')) : !!MC.isOwner);
  const canManage = () => (typeof MC.can === 'function' ? MC.can('brand_portal_manage') : !!MC.isOwner);

  const CATEGORIES = [
    { id: 'logos', title: 'Logos', blurb: 'Horizontal is preferred. Use stacked when space is tight.' },
    { id: 'sru-lockups', title: 'SRU Co-branded Lockups', blurb: 'Official SR University + GDG on Campus co-branding lockups.' },
    { id: 'partner-logos', title: 'Sponsor & Partner Logos', blurb: 'Approved partner marks for co-hosted events and certificates.' },
    { id: 'event-recaps', title: 'Event Recap Kits', blurb: 'Post-event highlight photos and ready-to-share graphics.' },
    { id: 'slide-decks', title: 'Slide Decks', blurb: 'Master speaker and workshop presentation templates.' },
    { id: 'print-files', title: 'Print & Swag Files', blurb: 'Standees, lanyards, stickers, and print-ready artwork.' },
    { id: 'landing-headers', title: 'Landing page headers', blurb: 'Hero image at the top of a chapter landing page.' },
    { id: 'bevy-headers', title: 'Bevy headers', blurb: 'Header for your chapter page on the community platform.' },
    { id: 'web-banners', title: 'Website banners', blurb: 'Banners for your site, in three widths.' },
    { id: 'blog-images', title: 'Blog post images', blurb: 'Illustrated covers for posts and articles.' },
    { id: 'email-headers', title: 'Email headers', blurb: 'Header image for newsletters and announcements.' },
    { id: 'badges', title: 'Developer profile badges', blurb: 'Member, speaker and organizer badges for developer profiles.' },
    { id: 'documents', title: 'Documents', blurb: 'Email signature template and official docs.' }
  ];

  const TOOLS = [
    ['Brand Guide', 'SRU naming rules, Do/Don\'ts, CSS/Tailwind/JSON tokens', '/brand-portal/brand.html', 'Palette'],
    ['Asset Library', 'Search, filter & ZIP export of all private brand files', '/brand-portal/library.html', 'Assets'],
    ['Profile Badges', 'Member, speaker & organizer badges (PNG/SVG)', '/brand-portal/badges.html', 'Badges'],
    ['Templates', 'Social, signage, swag & slide previews + Drive links', '/brand-portal/templates.html', 'Templates'],
    ['Asset Editor', 'Customize text, colors & overlays on any brand asset', '/brand-portal/editor.html', 'Editor'],
    ['Poster Studio', 'Team reveal carousels (PNG / JPG / ZIP / PDF) + live team sync', '/brand-portal/poster.html', 'Studio'],
    ['Certificate Studio', 'Batch PDF certificates synced with live event attendance', '/brand-portal/certificate.html', 'Studio'],
    ['Letterhead Studio', 'Official A4 letterhead + live SRU team roster sync', '/brand-portal/letterhead.html', 'Studio'],
    ['Email Signature', 'SRU-prefilled Gmail & Outlook signature + team picker', '/brand-portal/signature.html', 'Tool'],
    ['Naming & Messaging', 'GDG on Campus SR University names & copy checker', '/brand-portal/naming.html', 'Tool']
  ];

  const SRU_COLORS_CSS = `:root {
  /* GDG on Campus SR University — Core Palette */
  --gdg-blue-500: #4285F4;
  --gdg-green-500: #34A853;
  --gdg-yellow-600: #F9AB00;
  --gdg-red-500: #EA4335;
  /* Halftones */
  --gdg-halftone-blue: #57CAFF;
  --gdg-halftone-green: #5CDB6D;
  --gdg-halftone-yellow: #FFD427;
  --gdg-halftone-red: #FF7DAF;
  /* Pastels */
  --gdg-pastel-blue: #C3ECF6;
  --gdg-pastel-green: #CCF6C5;
  --gdg-pastel-yellow: #FFE7A5;
  --gdg-pastel-red: #F8D8D8;
  /* Neutrals */
  --gdg-off-white: #F0F0F0;
  --gdg-black-02: #1E1E1E;
}
`;

  const SRU_GUIDE_TXT = `GDG on Campus SR University — Quick Brand Rules
================================================
Full name:        Google Developer Group on Campus SR University
Short name:       GDG on Campus SR University
Organizer title:  GDG on Campus Organizer
Hashtag:          #GDGOnCampus
Website:          https://gdgsru.pages.dev
Contact:          gdg@sru.edu.in

Primary Font:     Google Sans (400, 500, 600, 700)
Secondary Font:   Roboto Mono

Do:
- Keep clear space equal to the height of the GDG bracket mark.
- Use high-contrast pairings (White on Blue/Green/Red 500; Black 02 on pastel/white).
- Separate SRU co-branding lockups with a thin vertical divider.

Avoid:
- Never say "GDG" alone or drop "on Campus".
- Never use #GDG instead of #GDGOnCampus.
- Never stretch, recolor, or place dark logos on busy dark photos.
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
    if (error || !data?.signedUrl) {
      return { ok: false, reason: error?.message || 'Private bucket or manifest not uploaded yet.' };
    }
    const r = await fetch(data.signedUrl, { cache: 'no-store' });
    if (!r.ok) return { ok: false, reason: `Manifest fetch returned ${r.status}` };
    const json = await r.json();
    return { ok: true, manifest: json };
  }

  async function saveManifest(items) {
    const catOrder = Object.fromEntries(CATEGORIES.map((c, i) => [c.id, i]));
    const sorted = [...items].sort((a, b) => (catOrder[a.category] ?? 99) - (catOrder[b.category] ?? 99) || String(a.path || '').localeCompare(String(b.path || '')));
    const categories = CATEGORIES.map((c) => ({
      id: c.id,
      title: c.title,
      blurb: c.blurb,
      count: sorted.filter((i) => i.category === c.id).length
    })).filter((c) => c.count > 0);
    const payload = new Blob([JSON.stringify({ categories, items: sorted }, null, 2)], { type: 'application/json' });
    const { error } = await sb().storage.from(BUCKET).upload(MANIFEST_PATH, payload, { upsert: true, contentType: 'application/json' });
    if (error) throw error;
    return { categories, items: sorted };
  }

  function safeSeg(name) {
    return String(name || 'file').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'file';
  }

  async function renderBrandPortal() {
    if (!canView()) {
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
      <button type="button" class="button-outline" id="mc-bp-kit">Download Brand Kit (.zip)</button>
      <a class="button" href="/brand-portal/">Open full portal →</a>
    `;

    const cardsHtml = TOOLS.map(([title, desc, href, tag]) => `
      <a href="${href}" style="display:flex;flex-direction:column;gap:8px;padding:16px;border-radius:14px;border:1px solid var(--line, #e2e8f0);background:var(--surface, #fff);text-decoration:none;color:inherit;transition:border-color .15s ease">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <b style="font-size:14.5px;color:var(--ink, #111827)">${esc(title)}</b>
          <span class="tag blue" style="font-size:10.5px">${esc(tag)}</span>
        </div>
        <span class="muted small" style="line-height:1.45">${esc(desc)}</span>
      </a>
    `).join('');

    const manageHtml = canManage() ? `
      <div class="admin-panel" style="margin-top:18px">
        <h2 style="margin:0 0 6px;font-size:16px">Upload &amp; Manage Official Assets</h2>
        <p class="muted small" style="margin:0 0 14px">Add SRU co-branded lockups, sponsor logos, slide decks, print files, or recap kits straight to private storage — no terminal script required.</p>
        <form id="mc-bp-upload-form" class="admin-form">
          <label>Category
            <select name="category">
              ${CATEGORIES.map((c) => `<option value="${c.id}">${esc(c.title)}</option>`).join('')}
            </select>
          </label>
          <label>Display Label
            <input type="text" name="label" placeholder="e.g. SRU Horizontal Lockup (Light)" required>
          </label>
          <label>Tags (comma-separated, optional)
            <input type="text" name="tags" placeholder="e.g. sru, print, lockup, sponsor">
          </label>
          <label>Asset File
            <input type="file" name="file" accept="image/*,.svg,.pdf,.docx,.pptx,.zip" required>
          </label>
          <div class="full">
            <button type="submit" id="mc-bp-upload-btn">Upload to Private Storage</button>
            <span id="mc-bp-upload-status" class="muted small" style="margin-left:10px"></span>
          </div>
        </form>
        <div id="mc-bp-asset-mgr" style="margin-top:18px"></div>
      </div>
    ` : '';

    setWorkspace('Brand Portal', `
      <p class="mc-lead">Private <b>GDG on Campus SR University</b> brand guide, asset library, templates, and design studios. Restricted to Owners and organizers enabled in <b>Access &amp; Roles</b>.</p>
      <div id="mc-bp-status" style="margin-bottom:14px"></div>
      <form id="mc-bp-search-form" style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap">
        <input type="search" id="mc-bp-search" placeholder="Search private logos, banners, badges, tags…" style="flex:1 1 260px;padding:10px 14px;border-radius:10px;border:1px solid var(--line, #e2e8f0);background:var(--surface, #fff);font-size:13.5px">
        <button type="submit" class="button-outline">Search Library</button>
      </form>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px;margin-bottom:20px">
        ${cardsHtml}
      </div>
      ${manageHtml}
      <div class="admin-panel" style="padding:14px 16px;margin-top:18px">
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

    $('#mc-bp-search-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = ($('#mc-bp-search')?.value || '').trim();
      location.href = '/brand-portal/library.html' + (q ? `?q=${encodeURIComponent(q)}` : '');
    });

    $('#mc-bp-toggle-embed')?.addEventListener('click', (e) => {
      const host = $('#mc-bp-embed-host');
      const iframe = host?.querySelector('iframe');
      if (!host || !iframe) return;
      const show = host.hidden;
      host.hidden = !show;
      if (show && !iframe.getAttribute('src')) iframe.src = iframe.dataset.src;
      e.currentTarget.textContent = show ? 'Hide embedded portal' : 'Show embedded portal';
    });

    const statusEl = $('#mc-bp-status');
    const st = await fetchManifest();
    let currentManifest = st.ok ? st.manifest : { categories: [], items: [] };

    if (statusEl) {
      if (st.ok) {
        statusEl.innerHTML = `<div style="background:rgba(52,168,83,0.1);border:1px solid rgba(52,168,83,0.35);border-radius:12px;padding:10px 14px;font-size:13px;line-height:1.45">
          <b>Private storage connected</b> — <b>${(currentManifest.items || []).length}</b> official assets across <b>${(currentManifest.categories || []).length}</b> categories in <code>brand-portal-assets</code>.
        </div>`;
      } else {
        statusEl.innerHTML = `<div style="background:rgba(251,188,4,0.12);border:1px solid rgba(251,188,4,0.45);border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.5">
          <b>One-time setup required for private assets</b><br>
          1. Run <code>supabase/migrations/20261228120000_brand_portal_private_bucket.sql</code> in Supabase SQL Editor.<br>
          2. Run <code>python scripts/upload-brand-portal-assets.py</code>.<br>
          <span class="muted small">Check detail: ${esc(st.reason)}</span>
        </div>`;
      }
    }

    // One-click Full SRU Brand Kit (.zip)
    $('#mc-bp-kit')?.addEventListener('click', async (e) => {
      const btn = e.currentTarget;
      if (!st.ok) return toast('Private storage is not connected yet.');
      const orig = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Building Brand Kit…';
      try {
        const JSZip = await loadJSZip();
        const zip = new JSZip();
        zip.file('gdg-sru-colors.css', SRU_COLORS_CSS);
        zip.file('BRAND-QUICK-GUIDE.txt', SRU_GUIDE_TXT);
        const logos = (currentManifest.items || []).filter((i) => ['logos', 'sru-lockups'].includes(i.category));
        if (logos.length) {
          const { data: signed } = await sb().storage.from(BUCKET).createSignedUrls(logos.map((l) => l.storagePath), 300);
          const urlMap = Object.fromEntries((signed || []).map((r) => [r.path, r.signedUrl]));
          await Promise.all(logos.map(async (it) => {
            const u = urlMap[it.storagePath];
            if (!u) return;
            const resp = await fetch(u);
            if (resp.ok) zip.file(`logos/${it.fileName}`, await resp.blob());
          }));
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'gdg-sru-brand-kit.zip';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        await audit('download_brand_kit', 'brand_portal', `${logos.length} logos + tokens`);
        toast('Downloaded gdg-sru-brand-kit.zip', true);
      } catch (err) {
        toast(err?.message || 'Could not build Brand Kit.');
      } finally {
        btn.disabled = false;
        btn.textContent = orig;
      }
    });

    // Manage Official Assets panel (Owners + brand_portal_manage)
    const renderMgrList = () => {
      const host = $('#mc-bp-asset-mgr');
      if (!host) return;
      const items = currentManifest.items || [];
      const customFirst = [...items].sort((a, b) => (b.uploaded_at || '').localeCompare(a.uploaded_at || ''));
      const shown = customFirst.slice(0, 20);
      host.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
          <b style="font-size:13px">Recent / Manageable Assets (${items.length} total · showing latest ${shown.length})</b>
          <a href="/brand-portal/library.html" class="small">View all →</a>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px">
          ${shown.map((it) => `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid var(--line, #e2e8f0);border-radius:10px;font-size:12.5px">
              <div style="min-width:0">
                <b>${esc(it.label || it.fileName)}</b>
                <div class="muted small">${esc(it.category)} · ${esc(it.fileName)}${Array.isArray(it.tags) && it.tags.length ? ` · ${esc(it.tags.join(', '))}` : ''}</div>
              </div>
              <button type="button" class="button-outline" style="color:#c5221f;padding:4px 10px;font-size:12px;flex:none" data-bp-del="${esc(it.id)}">Delete</button>
            </div>`).join('') || '<p class="muted small">No assets in manifest yet.</p>'}
        </div>`;
      host.querySelectorAll('[data-bp-del]').forEach((btn) => {
        btn.onclick = async () => {
          const it = (currentManifest.items || []).find((x) => x.id === btn.dataset.bpDel);
          if (!it) return;
          const ok = await confirmDialog({
            title: `Delete "${it.label || it.fileName}"?`,
            body: 'This removes the file from private Storage and the Asset Library manifest.',
            confirm: 'Delete asset',
            danger: true
          });
          if (!ok) return;
          btn.disabled = true;
          try {
            await sb().storage.from(BUCKET).remove([it.storagePath]);
            const nextItems = (currentManifest.items || []).filter((x) => x.id !== it.id);
            currentManifest = await saveManifest(nextItems);
            await audit('delete', 'brand_portal_assets', it.storagePath);
            toast(`Deleted ${it.fileName}.`, true);
            renderMgrList();
          } catch (err) {
            btn.disabled = false;
            toast(err?.message || 'Could not delete asset.');
          }
        };
      });
    };

    if (canManage()) {
      renderMgrList();
      const upForm = $('#mc-bp-upload-form');
      upForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const cat = upForm.elements.category.value;
        const label = upForm.elements.label.value.trim();
        const tags = upForm.elements.tags.value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
        const file = upForm.elements.file.files?.[0];
        if (!file || !label) return;
        const btn = $('#mc-bp-upload-btn');
        const msg = $('#mc-bp-upload-status');
        btn.disabled = true;
        msg.textContent = 'Uploading…';
        try {
          const fname = `${Date.now()}-${safeSeg(file.name)}`;
          const rel = `${cat}/${fname}`;
          const storagePath = `assets/brand/${rel}`;
          const { error: upErr } = await sb().storage.from(BUCKET).upload(storagePath, file, {
            upsert: false,
            contentType: file.type || 'application/octet-stream'
          });
          if (upErr) throw upErr;
          const ext = (file.name.split('.').pop() || '').toLowerCase();
          const newItem = {
            id: `mc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            category: cat,
            storagePath,
            path: rel,
            fileName: fname,
            ext,
            bytes: file.size,
            color: null,
            variant: null,
            role: null,
            size: null,
            scale: null,
            w: null,
            h: null,
            kind: ['jpg', 'jpeg', 'png', 'svg', 'gif', 'webp'].includes(ext) ? 'image' : 'document',
            label,
            tags,
            uploaded_at: new Date().toISOString()
          };
          currentManifest = await saveManifest([...(currentManifest.items || []), newItem]);
          await audit('upload', 'brand_portal_assets', storagePath);
          upForm.reset();
          msg.textContent = 'Uploaded!';
          toast(`Uploaded "${label}" to private storage.`, true);
          renderMgrList();
        } catch (err) {
          msg.textContent = '';
          toast(err?.message || 'Upload failed.');
        } finally {
          btn.disabled = false;
        }
      });
    }
  }

  MC.pages['brand-portal'] = renderBrandPortal;
})();
