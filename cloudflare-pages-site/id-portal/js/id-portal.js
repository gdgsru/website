/* GDG on Campus SR University — Private ID Card Portal (Supabase-backed)
 * Gallery + Live Front/Back CR80 Editor + Team Directory prefill + Avatar Storage + PNG/PDF/ZIP Export.
 */
(function () {
  'use strict';

  const idp = window.GDGIdPortal;
  const esc = window.escapeHTML;
  const $ = (s, r) => (r || document).querySelector(s);
  const THEMES = [
    ['gdg-on-campus', 'GDG on Campus'],
    ['google', 'Google'],
    ['classic', 'Classic'],
    ['minimal', 'Minimal'],
    ['terminal', 'Terminal']
  ];
  const DOMAIN_KEYS = Object.keys(window.TECH_DOMAINS || { web: 1, android: 1, cloud: 1, aiml: 1, uiux: 1, cybersec: 1, datasci: 1, gamedev: 1, opensource: 1, other: 1 });

  let cards = [];
  let team = [];
  let avatarUrls = {};
  let editing = null;
  let avatarPendingBlob = null;
  let toastTimer = 0;

  function toast(msg) {
    let el = document.getElementById('idp-toast');
    if (!el) { el = document.createElement('div'); el.id = 'idp-toast'; el.className = 'idp-toast'; document.body.appendChild(el); }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
  }

  function setStatus(html, cls) {
    const el = $('#idpStatus');
    if (!el) return;
    el.hidden = !html;
    el.className = 'idp-status' + (cls ? ' ' + cls : '');
    el.innerHTML = html;
  }

  function applyTheme(theme) {
    const link = $('#idp-theme-css');
    const safe = THEMES.some(([k]) => k === theme) ? theme : 'gdg-on-campus';
    if (link) link.href = `/id-portal/css/themes/${safe}.css`;
  }

  function rowToCardData(r) {
    return {
      orgName: r.org_name || 'GDG on Campus',
      orgSubline: r.org_subline || 'SR University',
      missionLine: r.mission_line || '#GDGOnCampus',
      fullName: r.full_name || 'Member Name',
      frontRole: r.front_role || 'Member',
      node: r.node || 'SR University',
      term: r.term || '2026',
      backTitle: r.back_title || 'Core Team',
      department: r.department || '',
      accessBadge: r.access_badge || 'MEMBER',
      domains: Array.isArray(r.domains) ? r.domains : ['web', 'android', 'cloud', 'aiml'],
      github: r.github || '',
      linkedin: r.linkedin || '',
      discord: r.discord || '',
      email: r.email || '',
      returnAddress: r.return_address || 'gdg@sru.edu.in · gdgsru.pages.dev',
      profileUrl: r.profile_url || 'https://gdgsru.pages.dev',
      avatar: r._avatarPreview || (r.avatar_path ? avatarUrls[r.avatar_path] : '') || (r.card_data && r.card_data.avatarFallback) || '',
      avatarZoom: Number(r.avatar_zoom) || 100,
      avatarPosX: r.avatar_pos_x ?? 50,
      avatarPosY: r.avatar_pos_y ?? 32
    };
  }

  async function loadAll() {
    const sb = idp.getClient();
    const { data, error } = await sb.from('id_cards').select('*').order('updated_at', { ascending: false });
    if (error) {
      if (/does not exist|relation|schema cache/i.test(error.message || '')) {
        setStatus(`<b>One-time database setup required:</b> Run <code>supabase/migrations/20261228150000_id_card_portal.sql</code> in Supabase SQL Editor, then refresh.`, 'warn');
        cards = [];
        renderGallery();
        return false;
      }
      throw error;
    }
    cards = data || [];
    const paths = cards.map((c) => c.avatar_path).filter(Boolean);
    if (paths.length) avatarUrls = await idp.signMany(paths);
    setStatus(`<b>Private ID Card Studio connected</b> — <b>${cards.length}</b> saved card${cards.length === 1 ? '' : 's'} (restricted to <code>id_studio</code> permission).`, 'ok');

    // Load live Team Directory for quick prefill
    try {
      const tr = await sb.from('public_team_list').select('full_name,role,department,photo_url,email').order('sort_order');
      if (!tr.error && Array.isArray(tr.data)) team = tr.data;
    } catch (_) {}
    renderGallery();
    return true;
  }

  function renderGallery() {
    $('#idpGalleryView').hidden = false;
    $('#idpEditorView').hidden = true;
    $('#idpSearch').hidden = false;
    applyTheme('gdg-on-campus');

    const q = ($('#idpSearch')?.value || '').trim().toLowerCase();
    const shown = cards.filter((c) => !q || [c.full_name, c.front_role, c.department, c.term, c.access_badge, c.theme].join(' ').toLowerCase().includes(q));
    const host = $('#idpGalleryView');

    if (!shown.length) {
      host.innerHTML = `<div class="idp-empty">
        <h2 style="margin:0 0 8px">${cards.length ? 'No matching cards' : 'No ID cards yet'}</h2>
        <p style="color:#64748b;margin:0 0 18px">${cards.length ? 'Try another search term.' : 'Create your first official GDG on Campus SR University member ID card.'}</p>
        <button type="button" class="idp-btn primary" id="idpEmptyNew">+ Create ID Card</button>
      </div>`;
      $('#idpEmptyNew')?.addEventListener('click', () => openEditor(null));
      return;
    }

    host.innerHTML = `<div class="idp-grid">${shown.map((r) => `
      <article class="idp-card-tile" data-cid="${esc(r.id)}">
        <div class="idp-mini-stage"><div class="id-card" data-mini-front="${esc(r.id)}"></div></div>
        <div class="idp-tile-meta">
          <b>${esc(r.full_name || 'Untitled')}</b>
          <span>${esc(r.front_role || 'Member')}${r.department ? ` · ${esc(r.department)}` : ''} · ${esc(r.term || '')}</span>
        </div>
        <div class="idp-tile-actions">
          <button type="button" class="idp-btn primary" data-edit="${esc(r.id)}">Edit</button>
          <button type="button" class="idp-btn" data-dup="${esc(r.id)}">Duplicate</button>
          <button type="button" class="idp-btn danger" data-del="${esc(r.id)}">Delete</button>
        </div>
      </article>`).join('')}</div>`;

    shown.forEach((r) => {
      const fEl = host.querySelector(`[data-mini-front="${CSS.escape(r.id)}"]`);
      if (fEl) {
        const tmp = document.createElement('div');
        try { window.mountCard(fEl, tmp, rowToCardData(r)); } catch (_) {}
      }
    });

    host.querySelectorAll('[data-edit]').forEach((b) => {
      b.onclick = () => {
        const row = cards.find((x) => x.id === b.dataset.edit);
        if (row) openEditor(row);
      };
    });
    host.querySelectorAll('[data-dup]').forEach((b) => {
      b.onclick = async () => {
        const src = cards.find((x) => x.id === b.dataset.dup);
        if (!src) return;
        const copy = { ...src };
        delete copy.id; delete copy.created_at; delete copy.updated_at;
        copy.full_name = `${src.full_name || 'Member'} (Copy)`;
        const { error } = await idp.getClient().from('id_cards').insert(copy);
        if (error) return toast(error.message);
        await idp.logAction('duplicate', copy.full_name);
        toast('Duplicated card');
        await loadAll();
      };
    });
    host.querySelectorAll('[data-del]').forEach((b) => {
      b.onclick = async () => {
        const row = cards.find((x) => x.id === b.dataset.del);
        if (!row || !confirm(`Delete ID card for "${row.full_name}"?`)) return;
        const sb = idp.getClient();
        if (row.avatar_path) await sb.storage.from(idp.bucket).remove([row.avatar_path]).catch(() => {});
        const { error } = await sb.from('id_cards').delete().eq('id', row.id);
        if (error) return toast(error.message);
        await idp.logAction('delete', row.full_name);
        toast('Deleted card');
        await loadAll();
      };
    });
  }

  function freshCard() {
    return {
      id: null,
      full_name: '',
      front_role: 'Core Team Member',
      department: 'Engineering',
      back_title: 'Core Team',
      node: 'SR University',
      term: '2026',
      access_badge: 'MEMBER',
      org_name: 'GDG on Campus',
      org_subline: 'SR University',
      mission_line: '#GDGOnCampus',
      return_address: 'gdg@sru.edu.in · gdgsru.pages.dev',
      theme: 'gdg-on-campus',
      domains: ['web', 'android', 'cloud', 'aiml'],
      github: '', linkedin: '', discord: '', email: '',
      profile_url: 'https://gdgsru.pages.dev',
      avatar_path: null,
      avatar_zoom: 100,
      avatar_pos_x: 50,
      avatar_pos_y: 32,
      card_data: {}
    };
  }

  function paintLiveCards() {
    const f = $('#liveFront'), b = $('#liveBack');
    if (!f || !b || !editing) return;
    applyTheme(editing.theme);
    try { window.mountCard(f, b, rowToCardData(editing)); } catch (e) { console.error(e); }
  }

  function openEditor(row) {
    avatarPendingBlob = null;
    editing = row ? JSON.parse(JSON.stringify(row)) : freshCard();
    editing._avatarPreview = editing.avatar_path ? (avatarUrls[editing.avatar_path] || '') : '';
    $('#idpGalleryView').hidden = true;
    $('#idpEditorView').hidden = false;
    $('#idpSearch').hidden = true;

    const host = $('#idpEditorView');
    host.innerHTML = `
      <div class="idp-editor">
        <form class="idp-panel" id="idpForm">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
            <h2>${editing.id ? 'Edit ID Card' : 'New ID Card'}</h2>
            <button type="button" class="idp-btn" id="idpBackBtn" style="padding:5px 11px;font-size:12px">← Gallery</button>
          </div>
          ${team.length ? `<div class="idp-fld"><label for="idpTeamPick">Quick-fill from Team Directory</label>
            <select id="idpTeamPick"><option value="">Choose a team member…</option>${team.map((m, i) => `<option value="${i}">${esc(m.full_name)} — ${esc(m.role || m.department || '')}</option>`).join('')}</select></div>` : ''}
          <div class="idp-row2">
            <div class="idp-fld"><label>Full Name *</label><input name="full_name" required value="${esc(editing.full_name)}" placeholder="Narayan Bora"></div>
            <div class="idp-fld"><label>Front Role</label><input name="front_role" value="${esc(editing.front_role)}" placeholder="Web Lead"></div>
          </div>
          <div class="idp-row2">
            <div class="idp-fld"><label>Back Title</label><input name="back_title" value="${esc(editing.back_title)}" placeholder="Core Team"></div>
            <div class="idp-fld"><label>Department</label><input name="department" value="${esc(editing.department)}" placeholder="Web Development"></div>
          </div>
          <div class="idp-row2">
            <div class="idp-fld"><label>Access Badge</label><select name="access_badge">${['MEMBER', 'CORE TEAM', 'LEAD', 'ORGANIZER', 'SPEAKER', 'MENTOR'].map((b) => `<option${editing.access_badge === b ? ' selected' : ''}>${b}</option>`).join('')}</select></div>
            <div class="idp-fld"><label>Theme</label><select name="theme">${THEMES.map(([k, t]) => `<option value="${k}"${editing.theme === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
          </div>
          <div class="idp-row2">
            <div class="idp-fld"><label>Node / Campus</label><input name="node" value="${esc(editing.node)}"></div>
            <div class="idp-fld"><label>Term / Year</label><input name="term" value="${esc(editing.term)}"></div>
          </div>
          <div class="idp-row2">
            <div class="idp-fld"><label>Org Header</label><input name="org_name" value="${esc(editing.org_name)}"></div>
            <div class="idp-fld"><label>Subline</label><input name="org_subline" value="${esc(editing.org_subline)}"></div>
          </div>
          <div class="idp-fld"><label>Member Photo (saved to private bucket)</label>
            <input type="file" id="idpAvatarFile" accept="image/*">
          </div>
          <div class="idp-row2">
            <div class="idp-fld"><label>Photo Zoom (<span id="lblZ">${editing.avatar_zoom}%</span>)</label><input type="range" name="avatar_zoom" min="100" max="260" value="${editing.avatar_zoom}"></div>
            <div class="idp-fld"><label>Photo Y (<span id="lblY">${editing.avatar_pos_y}%</span>)</label><input type="range" name="avatar_pos_y" min="0" max="100" value="${editing.avatar_pos_y}"></div>
          </div>
          <div class="idp-fld"><label>Photo X (<span id="lblX">${editing.avatar_pos_x}%</span>)</label><input type="range" name="avatar_pos_x" min="0" max="100" value="${editing.avatar_pos_x}"></div>
          <div class="idp-fld"><label>Domains</label><div class="idp-domains">
            ${DOMAIN_KEYS.map((dk) => `<label><input type="checkbox" name="domain" value="${dk}"${(editing.domains || []).includes(dk) ? ' checked' : ''}> ${esc((window.TECH_DOMAINS && window.TECH_DOMAINS[dk]?.label) || dk)}</label>`).join('')}
          </div></div>
          <div class="idp-row2">
            <div class="idp-fld"><label>GitHub</label><input name="github" value="${esc(editing.github)}" placeholder="username"></div>
            <div class="idp-fld"><label>LinkedIn</label><input name="linkedin" value="${esc(editing.linkedin)}" placeholder="handle"></div>
          </div>
          <div class="idp-row2">
            <div class="idp-fld"><label>Discord</label><input name="discord" value="${esc(editing.discord)}" placeholder="handle"></div>
            <div class="idp-fld"><label>Tagline</label><input name="mission_line" value="${esc(editing.mission_line)}"></div>
          </div>
          <div class="idp-fld"><label>QR Profile / Verify URL</label><input name="profile_url" type="url" value="${esc(editing.profile_url)}"></div>
          <div class="idp-fld"><label>Return Address (Back)</label><input name="return_address" value="${esc(editing.return_address)}"></div>
          <div style="display:flex;gap:8px;margin-top:6px">
            <button type="submit" class="idp-btn primary" id="idpSaveBtn" style="flex:1">Save Card</button>
            <button type="button" class="idp-btn" id="idpCancelBtn">Cancel</button>
          </div>
        </form>
        <div class="idp-stage">
          <div class="idp-cards-pair">
            <div class="idp-card-col"><small>Front (54 × 86 mm)</small><div class="id-card" id="liveFront"></div></div>
            <div class="idp-card-col"><small>Back (54 × 86 mm)</small><div class="id-card card-back" id="liveBack"></div></div>
          </div>
          <div class="idp-export-row">
            <button type="button" class="idp-btn" id="expFront">Download Front PNG</button>
            <button type="button" class="idp-btn" id="expBack">Download Back PNG</button>
            <button type="button" class="idp-btn green" id="expPdf">Download Print PDF</button>
          </div>
        </div>
      </div>`;

    const form = $('#idpForm');
    paintLiveCards();

    $('#idpBackBtn').onclick = () => renderGallery();
    $('#idpCancelBtn').onclick = () => renderGallery();
    $('#idpTeamPick')?.addEventListener('change', (e) => {
      const m = team[Number(e.target.value)];
      if (!m) return;
      editing.full_name = m.full_name || '';
      editing.front_role = m.role || '';
      editing.department = m.department || '';
      editing.email = m.email || '';
      if (m.photo_url) editing._avatarPreview = m.photo_url;
      ['full_name', 'front_role', 'department'].forEach((k) => { if (form.elements[k]) form.elements[k].value = editing[k]; });
      paintLiveCards();
    });

    form.addEventListener('input', (e) => {
      const n = e.target.name;
      if (!n) return;
      if (n === 'domain') {
        editing.domains = [...form.querySelectorAll('input[name="domain"]:checked')].map((x) => x.value);
      } else if (['avatar_zoom', 'avatar_pos_x', 'avatar_pos_y'].includes(n)) {
        editing[n] = parseInt(e.target.value, 10) || 0;
        $('#lblZ').textContent = `${editing.avatar_zoom}%`;
        $('#lblX').textContent = `${editing.avatar_pos_x}%`;
        $('#lblY').textContent = `${editing.avatar_pos_y}%`;
      } else {
        editing[n] = e.target.value;
      }
      paintLiveCards();
    });

    $('#idpAvatarFile').addEventListener('change', async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        const res = await window.ImageUtils.shrinkFile(f, 900, { alpha: false });
        editing._avatarPreview = res.dataUrl;
        const blobResp = await fetch(res.dataUrl);
        avatarPendingBlob = await blobResp.blob();
        paintLiveCards();
        toast('Photo ready — click Save Card to store securely.');
      } catch (_) { toast('Could not read that image.'); }
    });

    form.onsubmit = async (e) => {
      e.preventDefault();
      const btn = $('#idpSaveBtn');
      btn.disabled = true; btn.textContent = 'Saving…';
      try {
        const sb = idp.getClient();
        if (avatarPendingBlob) {
          const path = `avatars/${Date.now()}-${(editing.full_name || 'member').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.jpg`;
          const { error: upErr } = await sb.storage.from(idp.bucket).upload(path, avatarPendingBlob, { contentType: 'image/jpeg', upsert: false });
          if (upErr) throw upErr;
          editing.avatar_path = path;
          avatarPendingBlob = null;
        }
        const payload = {
          full_name: editing.full_name.trim(),
          front_role: editing.front_role.trim(),
          department: editing.department.trim(),
          back_title: editing.back_title.trim(),
          node: editing.node.trim(),
          term: editing.term.trim(),
          access_badge: editing.access_badge,
          org_name: editing.org_name.trim(),
          org_subline: editing.org_subline.trim(),
          mission_line: editing.mission_line.trim(),
          return_address: editing.return_address.trim(),
          theme: editing.theme,
          domains: editing.domains,
          github: editing.github.trim(),
          linkedin: editing.linkedin.trim(),
          discord: editing.discord.trim(),
          email: editing.email.trim(),
          profile_url: editing.profile_url.trim(),
          avatar_path: editing.avatar_path,
          avatar_zoom: editing.avatar_zoom,
          avatar_pos_x: editing.avatar_pos_x,
          avatar_pos_y: editing.avatar_pos_y,
          updated_at: new Date().toISOString()
        };
        if (editing.id) {
          const { error } = await sb.from('id_cards').update(payload).eq('id', editing.id);
          if (error) throw error;
          await idp.logAction('update', payload.full_name);
        } else {
          const { data, error } = await sb.from('id_cards').insert(payload).select('id').single();
          if (error) throw error;
          editing.id = data.id;
          await idp.logAction('create', payload.full_name);
        }
        toast('ID card saved!');
        await loadAll();
      } catch (err) {
        toast('Save failed: ' + (err?.message || 'error'));
      } finally {
        btn.disabled = false; btn.textContent = 'Save Card';
      }
    };

    const renderSideCanvas = async (el) => {
      const prev = el.style.transform, prevMb = el.style.marginBottom;
      el.style.transform = 'none'; el.style.marginBottom = '0';
      try {
        return await window.html2canvas(el, { scale: 4, backgroundColor: '#ffffff', useCORS: true, logging: false });
      } finally {
        el.style.transform = prev; el.style.marginBottom = prevMb;
      }
    };
    const slug = (s) => String(s || 'card').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';
    const dl = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); };

    $('#expFront').onclick = async () => {
      const c = await renderSideCanvas($('#liveFront'));
      c.toBlob((b) => dl(b, `${slug(editing.full_name)}-front.png`), 'image/png');
    };
    $('#expBack').onclick = async () => {
      const c = await renderSideCanvas($('#liveBack'));
      c.toBlob((b) => dl(b, `${slug(editing.full_name)}-back.png`), 'image/png');
    };
    $('#expPdf').onclick = async () => {
      const cf = await renderSideCanvas($('#liveFront'));
      const cb = await renderSideCanvas($('#liveBack'));
      const pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: [54, 86] });
      pdf.addImage(cf.toDataURL('image/png'), 'PNG', 0, 0, 54, 86);
      pdf.addPage([54, 86], 'portrait');
      pdf.addImage(cb.toDataURL('image/png'), 'PNG', 0, 0, 54, 86);
      pdf.save(`${slug(editing.full_name)}-id-card.pdf`);
      await idp.logAction('export_pdf', editing.full_name);
    };
  }

  $('#idpNewBtn').onclick = () => openEditor(null);
  $('#idpSearch').oninput = () => renderGallery();
  $('#idpZipAll').onclick = async () => {
    if (!cards.length) return toast('No cards to export.');
    const btn = $('#idpZipAll');
    btn.disabled = true; btn.textContent = 'Building ZIP…';
    try {
      const zip = new window.JSZip();
      const stage = document.createElement('div');
      stage.style.cssText = 'position:fixed;left:-9999px;top:0;display:flex;gap:12px';
      document.body.appendChild(stage);
      for (const r of cards) {
        applyTheme(r.theme);
        stage.innerHTML = `<div class="id-card" id="zf"></div><div class="id-card card-back" id="zb"></div>`;
        window.mountCard(stage.querySelector('#zf'), stage.querySelector('#zb'), rowToCardData(r));
        await new Promise((res) => setTimeout(res, 60));
        const cf = await window.html2canvas(stage.querySelector('#zf'), { scale: 3, backgroundColor: '#fff', useCORS: true, logging: false });
        const cb = await window.html2canvas(stage.querySelector('#zb'), { scale: 3, backgroundColor: '#fff', useCORS: true, logging: false });
        const name = (r.full_name || r.id).toLowerCase().replace(/[^a-z0-9]+/g, '-');
        zip.file(`${name}-front.png`, await new Promise((res) => cf.toBlob(res, 'image/png')));
        zip.file(`${name}-back.png`, await new Promise((res) => cb.toBlob(res, 'image/png')));
      }
      stage.remove();
      const blob = await zip.generateAsync({ type: 'blob' });
      const u = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = u; a.download = 'gdg-sru-id-cards.zip'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
      await idp.logAction('export_zip', `${cards.length} cards`);
      toast(`Exported ${cards.length} cards as ZIP`);
    } catch (err) {
      toast('ZIP export failed: ' + (err?.message || 'error'));
    } finally {
      btn.disabled = false; btn.textContent = 'Export All ZIP';
    }
  };

  (async () => {
    try { await idp.ready; } catch (_) { return; }
    await loadAll();
  })();
})();
