/* GDG on Campus SR University — Original ID Card Studio (Supabase-backed)
 * Preserves the exact gdg-portal v4 UI & workflows:
 *   - Ledger sidebar: Dashboard, Create card, Saved cards (badge), Activity log + Studio/MC links
 *   - Dashboard: masthead, torn-ticket stat ledger, welcome hero, recent fanned cards
 *   - Create card: theme swatches, top-4 domains (+Other), Team Directory quick-fill,
 *     3D tilt holo preview, "Move things on the card" drag/resize/nudge, baked 4x PNG & CR80 PDF
 *   - Saved cards: fanned/tilted card stack, search, sort, Export all (.zip), Backup/Restore, Clear all
 *   - Activity log: dot-coded rows from Supabase admin_audit_logs
 */
(function () {
  'use strict';

  const idp = window.GDGIdPortal;
  const esc = window.escapeHTML;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  const THEMES = [
    { id: 'gdg-on-campus', name: 'GDG on Campus' },
    { id: 'google', name: 'Google' },
    { id: 'classic', name: 'Classic' },
    { id: 'minimal', name: 'Minimal' },
    { id: 'terminal', name: 'Terminal' }
  ];

  const DOMAIN_OPTIONS = [
    { id: 'web', label: 'Web' },
    { id: 'android', label: 'Android' },
    { id: 'cloud', label: 'Cloud' },
    { id: 'aiml', label: 'AI/ML' },
    { id: 'uiux', label: 'UI/UX' },
    { id: 'cybersec', label: 'CyberSec' },
    { id: 'datasci', label: 'Data Science' },
    { id: 'gamedev', label: 'Game Dev' },
    { id: 'opensource', label: 'Open Source' },
    { id: 'other', label: 'Other' }
  ];
  const DOMAIN_LIMIT = 4;

  const FIELD_IDS = [
    'fullName', 'frontRole', 'backTitle', 'department',
    'term', 'node', 'accessBadge',
    'orgName', 'orgSubline', 'missionLine', 'returnAddress',
    'profileUrl', 'github', 'linkedin', 'discord'
  ];

  const EL_LABELS = {
    header: 'Logo and organization', avatar: 'Photo', name: 'Name', role: 'Role', code: 'Code block', footer: 'Tagline',
    'b-role': 'Back title', 'b-dept': 'Back subtitle', 'b-badge': 'Access badge', 'b-qr': 'QR code', 'b-scan': 'Scan text',
    'b-domains': 'Skill pills', 'b-social': 'Social links', 'b-return': 'Return address'
  };

  const DRAFT_KEY = 'gdg_id_studio_draft_v1';

  const DEFAULT_DATA = {
    id: null,
    fullName: '',
    frontRole: 'Member',
    backTitle: 'Team Member',
    department: 'Engineering',
    term: '2026',
    node: 'SR University',
    accessBadge: 'MEMBER',
    orgName: 'GDG on Campus',
    orgSubline: 'SR University',
    missionLine: '#GDGOnCampus',
    returnAddress: 'gdg@sru.edu.in · gdgsru.pages.dev',
    profileUrl: 'https://gdgsru.pages.dev',
    github: '',
    linkedin: '',
    discord: '',
    email: '',
    avatar: null,
    avatarPath: null,
    avatarZoom: 100,
    avatarPosX: 50,
    avatarPosY: 32,
    logo: null,
    theme: 'gdg-on-campus',
    domains: ['web', 'android', 'cloud', 'aiml'],
    domainOther: '',
    layout: {},
    nameFit: true,
    createdAt: null
  };

  let cards = [];
  let team = [];
  let avatarUrls = {};
  let state = cloneState(DEFAULT_DATA);
  let currentTab = 'dashboard';
  let dirtySinceSave = false;
  let pendingAvatarBlob = null;
  let toastTimer = 0;
  let draftTimer = 0;
  let renderTimer = 0;
  let bakeSeq = 0;
  let bakeRaf = 0;
  let layoutOn = false;
  let layoutSel = null;
  let layoutDrag = null;
  let thumbObserver = null;

  function cloneState(src) {
    return JSON.parse(JSON.stringify(src || DEFAULT_DATA));
  }

  function slugify(s) {
    return String(s || 'card').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'card';
  }

  function showToast(msg, isErr) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.toggle('toast-error', !!isErr);
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function timeAgo(iso) {
    if (!iso) return '—';
    const sec = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
    if (sec < 60) return 'just now';
    const min = Math.round(sec / 60);
    if (min < 60) return `${min}m ago`;
    const hr = Math.round(min / 60);
    if (hr < 24) return `${hr}h ago`;
    const d = Math.round(hr / 24);
    if (d < 30) return `${d}d ago`;
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function setSync(label, kind) {
    const pill = $('#syncPill'), lbl = $('#syncLabel');
    if (pill) pill.className = 'sync-pill' + (kind ? ' ' + kind : '');
    if (lbl) lbl.textContent = label;
  }

  function setBanner(html, isErr) {
    const b = $('#setupBanner');
    if (!b) return;
    b.hidden = !html;
    b.className = 'status-banner' + (isErr ? ' err' : '');
    b.innerHTML = html || '';
  }

  function splitReturn(addr) {
    const raw = String(addr || '').trim();
    if (!raw) return ['', ''];
    const parts = raw.split(/\s*[·|]\s*|\n+/).map((x) => x.trim()).filter(Boolean);
    return [parts[0] || '', parts.slice(1).join(' · ')];
  }

  function rowToState(r) {
    const extra = (r.card_data && typeof r.card_data === 'object') ? r.card_data : {};
    return {
      ...DEFAULT_DATA,
      id: r.id,
      fullName: r.full_name || '',
      frontRole: r.front_role || 'Member',
      backTitle: r.back_title || 'Team Member',
      department: r.department || '',
      term: r.term || '2026',
      node: r.node || 'SR University',
      accessBadge: r.access_badge || 'MEMBER',
      orgName: r.org_name || 'GDG on Campus',
      orgSubline: r.org_subline || 'SR University',
      missionLine: r.mission_line || '#GDGOnCampus',
      returnAddress: r.return_address || 'gdg@sru.edu.in · gdgsru.pages.dev',
      profileUrl: r.profile_url || 'https://gdgsru.pages.dev',
      github: r.github || '',
      linkedin: r.linkedin || '',
      discord: r.discord || '',
      email: r.email || '',
      avatarPath: r.avatar_path || null,
      avatar: (r.avatar_path ? avatarUrls[r.avatar_path] : '') || extra.avatarFallback || null,
      avatarZoom: Number(r.avatar_zoom) || 100,
      avatarPosX: r.avatar_pos_x ?? 50,
      avatarPosY: r.avatar_pos_y ?? 32,
      logo: extra.orgLogo || null,
      theme: THEMES.some((t) => t.id === r.theme) ? r.theme : 'gdg-on-campus',
      domains: Array.isArray(r.domains) ? r.domains : ['web', 'android', 'cloud', 'aiml'],
      domainOther: extra.domainOther || '',
      layout: (extra.layout && typeof extra.layout === 'object') ? extra.layout : {},
      nameFit: extra.nameFit !== false,
      createdAt: r.created_at || null,
      updatedAt: r.updated_at || r.created_at || null
    };
  }

  function stateToCardData(st) {
    const [returnLine1, returnLine2] = splitReturn(st.returnAddress);
    return {
      orgName: st.orgName || 'GDG on Campus',
      orgSubline: st.orgSubline || '',
      missionLine: st.missionLine || '',
      returnLine1,
      returnLine2,
      fullName: st.fullName || 'Member Name',
      frontRole: st.frontRole || 'Member',
      node: st.node || 'SR University',
      term: st.term || '2026',
      backTitle: st.backTitle || 'Core Team',
      department: st.department || '',
      accessBadge: st.accessBadge || 'MEMBER',
      domains: Array.isArray(st.domains) ? st.domains : ['web', 'android', 'cloud', 'aiml'],
      domainOther: st.domainOther || '',
      github: st.github || '',
      linkedin: st.linkedin || '',
      discord: st.discord || '',
      profileUrl: st.profileUrl || 'https://gdgsru.pages.dev',
      avatar: st.avatar || null,
      avatarZoom: Number(st.avatarZoom) || 100,
      avatarPosX: st.avatarPosX ?? 50,
      avatarPosY: st.avatarPosY ?? 32,
      logo: st.logo || null,
      layout: st.layout || {},
      nameFit: st.nameFit !== false
    };
  }

  function applyTheme(id) {
    const safe = THEMES.some((t) => t.id === id) ? id : 'gdg-on-campus';
    const link = $('#cardThemeLink');
    const href = `/id-portal/css/themes/${safe}.css`;
    if (link && !link.href.endsWith(href)) link.href = href;
    $$('.theme-swatch').forEach((btn) => btn.classList.toggle('active', btn.dataset.id === safe));
  }

  // ---- Navigation ----
  function switchTab(tab, opts = {}) {
    currentTab = tab;
    $$('.nav-link[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    ['dashboard', 'create', 'gallery', 'log'].forEach((t) => {
      const sec = $(`#view-${t}`);
      if (sec) sec.hidden = (t !== tab);
    });
    if (tab === 'dashboard') {
      applyTheme('gdg-on-campus');
      renderDashboard();
    } else if (tab === 'gallery') {
      applyTheme('gdg-on-campus');
      renderGallery();
    } else if (tab === 'create') {
      if (!opts.keepState) applyTheme(state.theme);
      fillFormFromState();
      renderPreview();
    } else if (tab === 'log') {
      renderLog();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // ---- Dashboard ----
  function renderDashboard() {
    $('#statTotal').textContent = String(cards.length);
    const badge = $('#navBadge');
    if (badge) {
      badge.textContent = String(cards.length);
      badge.style.display = cards.length > 0 ? 'inline-block' : 'none';
    }
    if (cards.length) {
      const latest = cards.reduce((a, b) => ((b.updated_at || '') > (a.updated_at || '') ? b : a), cards[0]);
      $('#statLast').textContent = timeAgo(latest.updated_at || latest.created_at);
      $('#welcomeHero').style.display = 'none';
      $('#recentSection').hidden = false;
      renderCardGrid($('#recentList'), cards.slice(0, 4));
    } else {
      $('#statLast').textContent = '—';
      $('#welcomeHero').style.display = 'flex';
      $('#recentSection').hidden = true;
    }
  }

  // ---- Live mini-card scaling for fanned gallery ----
  function scaleMiniCard(thumb) {
    const card = thumb.querySelector('.id-card');
    if (!card || !card.offsetWidth || !thumb.clientWidth) return;
    const scale = thumb.clientWidth / card.offsetWidth;
    card.style.transform = `scale(${scale})`;
  }

  function ensureThumbObserver() {
    if (thumbObserver || typeof ResizeObserver === 'undefined') return;
    thumbObserver = new ResizeObserver((entries) => {
      entries.forEach((en) => scaleMiniCard(en.target));
    });
  }

  function renderCardGrid(grid, rows) {
    if (!grid) return;
    grid.innerHTML = '';
    ensureThumbObserver();

    rows.forEach((r) => {
      const st = rowToState(r);
      const item = document.createElement('div');
      item.className = 'gallery-item';
      item.innerHTML = `
        <div class="gallery-thumb" title="Click to edit ${esc(st.fullName)}">
          <div class="id-card" data-mini="${esc(r.id)}"></div>
        </div>
        <div class="gallery-body">
          <div class="gallery-meta">
            <strong>${esc(st.fullName || 'Untitled')}</strong>
            <div class="meta-line"><span class="role-dot"></span><span>${esc(st.frontRole || 'Member')}${st.department ? ` · ${esc(st.department)}` : ''}</span></div>
          </div>
          <div class="gallery-actions">
            <button type="button" class="btn btn-ghost edit-btn" data-id="${esc(r.id)}">Edit</button>
            <button type="button" class="btn btn-ghost dup-btn" data-id="${esc(r.id)}">Duplicate</button>
            <button type="button" class="btn btn-primary dl-side-btn" data-id="${esc(r.id)}" data-side="front">Front</button>
            <button type="button" class="btn btn-primary dl-side-btn" data-id="${esc(r.id)}" data-side="back">Back</button>
            <button type="button" class="btn btn-danger del-btn" data-id="${esc(r.id)}" data-name="${esc(st.fullName)}">Delete</button>
          </div>
        </div>
      `;
      grid.appendChild(item);

      const thumb = item.querySelector('.gallery-thumb');
      const fEl = item.querySelector('.id-card');
      const tmp = document.createElement('div');
      try { window.mountCard(fEl, tmp, stateToCardData(st)); } catch (_) {}
      requestAnimationFrame(() => scaleMiniCard(thumb));
      if (thumbObserver) thumbObserver.observe(thumb);

      thumb.addEventListener('click', () => openForEdit(r));
    });

    grid.querySelectorAll('.edit-btn').forEach((b) => {
      b.onclick = () => {
        const row = cards.find((x) => x.id === b.dataset.id);
        if (row) openForEdit(row);
      };
    });
    grid.querySelectorAll('.dup-btn').forEach((b) => {
      b.onclick = async () => {
        const src = cards.find((x) => x.id === b.dataset.id);
        if (!src) return;
        const sb = idp.getClient();
        const copy = { ...src };
        delete copy.id; delete copy.created_at; delete copy.updated_at;
        copy.full_name = `${src.full_name || 'Member'} (Copy)`;
        if (src.avatar_path) {
          const ext = (src.avatar_path.split('.').pop() || 'jpg').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'jpg';
          const newPath = `avatars/${Date.now()}-${slugify(src.full_name)}-copy.${ext}`;
          const { error: cpErr } = await sb.storage.from(idp.bucket).copy(src.avatar_path, newPath);
          if (!cpErr) copy.avatar_path = newPath;
        }
        const { error } = await sb.from('id_cards').insert(copy);
        if (error) return showToast('Duplicate failed — ' + error.message, true);
        await idp.logAction('duplicate', copy.full_name);
        showToast('Card duplicated');
        await loadAll();
      };
    });
    grid.querySelectorAll('.dl-side-btn').forEach((b) => {
      b.onclick = async () => {
        const row = cards.find((x) => x.id === b.dataset.id);
        if (!row) return;
        const prev = b.textContent;
        b.disabled = true; b.textContent = '…';
        try {
          await downloadRowSide(row, b.dataset.side);
          showToast(`Downloaded ${b.dataset.side} PNG`);
        } catch (err) {
          showToast('Export failed — ' + (err?.message || 'error'), true);
        } finally {
          b.disabled = false; b.textContent = prev;
        }
      };
    });
    grid.querySelectorAll('.del-btn').forEach((b) => {
      b.onclick = async () => {
        const row = cards.find((x) => x.id === b.dataset.id);
        if (!row || !confirm(`Delete "${b.dataset.name || 'this card'}"? This cannot be undone.`)) return;
        const sb = idp.getClient();
        const { error } = await sb.from('id_cards').delete().eq('id', row.id);
        if (error) return showToast('Delete failed — ' + error.message, true);
        if (row.avatar_path) {
          // Only delete the photo from storage if NO other card still references it.
          const { count, error: cntErr } = await sb.from('id_cards').select('id', { count: 'exact', head: true }).eq('avatar_path', row.avatar_path);
          if (!cntErr && count === 0) {
            await sb.storage.from(idp.bucket).remove([row.avatar_path]).catch(() => {});
          }
        }
        await idp.logAction('delete', row.full_name);
        showToast('Card deleted');
        await loadAll();
      };
    });
  }

  // ---- Gallery ----
  function renderGallery() {
    const q = ($('#searchInput')?.value || '').trim().toLowerCase();
    const sort = $('#sortSelect')?.value || 'updated';
    let list = cards.filter((c) => !q || [c.full_name, c.front_role, c.department, c.term].join(' ').toLowerCase().includes(q));
    if (sort === 'name') list = list.slice().sort((a, b) => (a.full_name || '').localeCompare(b.full_name || ''));
    else if (sort === 'created') list = list.slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    else list = list.slice().sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at));

    const grid = $('#galleryGrid'), empty = $('#galleryEmpty'), msg = $('#galleryEmptyMsg');
    if (!list.length) {
      grid.innerHTML = '';
      empty.style.display = 'flex';
      msg.innerHTML = cards.length
        ? 'No cards match your search.'
        : 'No cards saved yet. <button type="button" class="linkish" id="emptyCreateBtn">Create one</button> and hit "Save to gallery".';
      $('#emptyCreateBtn')?.addEventListener('click', startNewCard);
      return;
    }
    empty.style.display = 'none';
    renderCardGrid(grid, list);
  }

  // ---- Activity Log ----
  async function renderLog() {
    const host = $('#logList'), empty = $('#logEmpty');
    host.innerHTML = '';
    try {
      const { data, error } = await idp.getClient()
        .from('admin_audit_logs')
        .select('action,record_id,actor_email,created_at')
        .eq('entity', 'id_cards')
        .order('created_at', { ascending: false })
        .limit(60);
      if (error || !data || !data.length) {
        host.hidden = true; empty.style.display = 'flex';
        return;
      }
      host.hidden = false; empty.style.display = 'none';
      const labels = {
        create: 'Created card', update: 'Updated card', duplicate: 'Duplicated card',
        delete: 'Deleted card', clear: 'Cleared cards', restore: 'Restored backup',
        export_pdf: 'Exported PDF', export_zip: 'Exported ZIP'
      };
      host.innerHTML = data.map((row) => `
        <div class="log-row" data-action="${esc(row.action)}">
          <span class="log-dot"></span>
          <span class="log-msg"><strong>${esc(labels[row.action] || row.action)}</strong>${row.record_id ? ` — ${esc(row.record_id)}` : ''}${row.actor_email ? ` <span style="color:var(--ink-faint)">(${esc(row.actor_email)})</span>` : ''}</span>
          <span class="log-time">${esc(timeAgo(row.created_at))}</span>
        </div>`).join('');
    } catch (_) {
      host.hidden = true; empty.style.display = 'flex';
    }
  }

  // ---- Create / Edit ----
  function openForEdit(row) {
    pendingAvatarBlob = null;
    state = rowToState(row);
    dirtySinceSave = false;
    $('#draftBanner').style.display = 'none';
    $('#pageTitle').textContent = 'Editing: ' + (state.fullName || 'Card');
    layoutSel = null;
    switchTab('create', { keepState: true });
    applyTheme(state.theme);
  }

  function startNewCard() {
    if (dirtySinceSave && currentTab === 'create' && !confirm('Start a new blank card? Unsaved changes will be lost.')) return;
    pendingAvatarBlob = null;
    state = cloneState(DEFAULT_DATA);
    dirtySinceSave = false;
    clearDraft();
    $('#draftBanner').style.display = 'none';
    $('#pageTitle').textContent = 'Create a new card';
    layoutSel = null;
    switchTab('create', { keepState: true });
    applyTheme(state.theme);
  }

  function renderThemePicker() {
    const wrap = $('#themePicker');
    if (!wrap) return;
    wrap.innerHTML = THEMES.map((t) => `<button type="button" class="theme-swatch" data-id="${t.id}">${esc(t.name)}</button>`).join('');
    wrap.querySelectorAll('.theme-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.theme = btn.dataset.id;
        dirtySinceSave = true;
        applyTheme(state.theme);
        scheduleDraftSave();
      });
    });
  }

  function renderDomainChecklist() {
    const wrap = $('#domainChecklist');
    if (!wrap) return;
    const selected = Array.isArray(state.domains) ? state.domains : [];
    wrap.innerHTML = DOMAIN_OPTIONS.map((opt) => {
      const checked = selected.includes(opt.id);
      return `<label class="domain-option ${checked ? 'checked' : ''}" data-id="${opt.id}">
        <input type="checkbox" value="${opt.id}" ${checked ? 'checked' : ''}> ${esc(opt.label)}
      </label>`;
    }).join('');
    updateDomainLimitUI();

    wrap.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const current = $$('input:checked', wrap).map((el) => el.value);
        if (current.length > DOMAIN_LIMIT) {
          cb.checked = false;
          showToast(`You can only pick ${DOMAIN_LIMIT} tech domains — uncheck one first.`, true);
          return;
        }
        state.domains = current;
        cb.closest('.domain-option').classList.toggle('checked', cb.checked);
        $('#domainOtherField').style.display = current.includes('other') ? 'block' : 'none';
        updateDomainLimitUI();
        scheduleRender();
      });
    });
    $('#domainOtherField').style.display = selected.includes('other') ? 'block' : 'none';
  }

  function updateDomainLimitUI() {
    const wrap = $('#domainChecklist');
    if (!wrap) return;
    const count = $$('input:checked', wrap).length;
    $('#domainCount').textContent = `(${count}/${DOMAIN_LIMIT})`;
    $$('.domain-option', wrap).forEach((lbl) => {
      const cb = lbl.querySelector('input');
      lbl.classList.toggle('at-limit', count >= DOMAIN_LIMIT && !cb.checked);
    });
  }

  function fillFormFromState() {
    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = state[id] ?? '';
    });
    $('#avatarZoom').value = state.avatarZoom ?? 100;
    $('#avatarPosX').value = state.avatarPosX ?? 50;
    $('#avatarPosY').value = state.avatarPosY ?? 32;
    $('#avatarAdjustField').style.display = state.avatar ? 'block' : 'none';
    $('#domainOther').value = state.domainOther ?? '';
    $('#nameFit').checked = state.nameFit !== false;
    renderThemePicker();
    applyTheme(state.theme);
    renderDomainChecklist();
  }

  function readFormIntoState() {
    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) state[id] = el.value;
    });
    state.domainOther = $('#domainOther').value;
  }

  function innerAvatarPx(el) {
    const bw = parseFloat(getComputedStyle(el).borderLeftWidth) || 0;
    const r = el.getBoundingClientRect().width;
    return r * (el.offsetWidth - 2 * bw) / (el.offsetWidth || 1);
  }

  async function putAvatarImg(el, url) {
    let im = el.querySelector('img.av-img');
    if (!im) {
      im = document.createElement('img');
      im.className = 'av-img';
      im.alt = '';
      im.style.cssText = 'display:block;width:100%;height:100%;border-radius:50%;';
      el.appendChild(im);
    }
    im.src = url;
    try { await im.decode(); } catch (_) {}
    el.style.backgroundImage = 'none';
    return im;
  }

  function queueBake() {
    cancelAnimationFrame(bakeRaf);
    bakeRaf = requestAnimationFrame(applyBake);
  }

  async function applyBake() {
    const seq = ++bakeSeq;
    const el = $('#frontCard .avatar');
    if (!el || !window.ImageUtils?.bakeAvatar) return;
    const srcImg = state.avatar || window.PLACEHOLDER_AVATAR;
    const px = innerAvatarPx(el);
    if (!px) return;
    const size = Math.round(px * Math.max(window.devicePixelRatio || 1, 1) * 2);
    try {
      const url = await window.ImageUtils.bakeAvatar(
        srcImg,
        state.avatar ? (state.avatarZoom ?? 100) : 100,
        state.avatar ? (state.avatarPosX ?? 50) : 50,
        state.avatar ? (state.avatarPosY ?? 32) : 50,
        size
      );
      if (seq !== bakeSeq) return;
      await putAvatarImg(el, url);
    } catch (_) {}
  }

  function renderPreview() {
    const f = $('#frontCard'), b = $('#backCard');
    if (!f || !b) return;
    window.mountCard(f, b, stateToCardData(state));
    $('#nameFit').checked = state.nameFit !== false;
    paintLayoutSel();
    queueBake();
    if (window.bindCardTilts) window.bindCardTilts(document);
  }

  function scheduleRender() {
    dirtySinceSave = true;
    clearTimeout(renderTimer);
    renderTimer = setTimeout(() => { readFormIntoState(); renderPreview(); }, 100);
    scheduleDraftSave();
  }

  // ---- Draft autosave (localStorage) ----
  function scheduleDraftSave() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      try {
        readFormIntoState();
        const safe = { ...state };
        if (safe.avatar && safe.avatar.startsWith('http')) delete safe.avatar;
        if (safe.avatar && safe.avatar.length > 400000) delete safe.avatar;
        localStorage.setItem(DRAFT_KEY, JSON.stringify({ editId: state.id || null, savedAt: new Date().toISOString(), data: safe }));
      } catch (_) {}
    }, 600);
  }
  function clearDraft() {
    try { localStorage.removeItem(DRAFT_KEY); } catch (_) {}
  }

  // ---- "Move things on the card" ----
  const layoutMap = () => (state.layout || (state.layout = {}));
  const layoutEntry = (k) => Object.assign({ dx: 0, dy: 0, s: 1 }, layoutMap()[k]);
  function setLayout(k, patch) {
    const e = Object.assign(layoutEntry(k), patch);
    if (Math.abs(e.dx) < 0.5 && Math.abs(e.dy) < 0.5 && Math.abs(e.s - 1) < 0.005) delete layoutMap()[k];
    else layoutMap()[k] = e;
  }
  function repaintLayout() {
    window.applyLayout($('#frontCard'), state.layout);
    window.applyLayout($('#backCard'), state.layout);
  }
  function paintLayoutSel() {
    $$('.el-selected').forEach((e) => e.classList.remove('el-selected'));
    if (layoutOn && layoutSel) {
      const root = $(layoutSel.card === 'front' ? '#frontCard' : '#backCard');
      const el = root?.querySelector(`[data-el="${layoutSel.key}"]`);
      if (el) el.classList.add('el-selected');
      else layoutSel = null;
    }
    $('#elScale').disabled = $('#elReset').disabled = !(layoutOn && layoutSel);
    $('#layoutSel').textContent = layoutSel
      ? `Selected: ${EL_LABELS[layoutSel.key] || layoutSel.key}. Drag to move, arrow keys to nudge.`
      : 'Click something on the card, then drag it. Arrow keys nudge it.';
    $('#elScale').value = layoutSel ? Math.round(layoutEntry(layoutSel.key).s * 100) : 100;
  }

  function bindLayoutEditor() {
    $('#layoutToggle').addEventListener('click', () => {
      layoutOn = !layoutOn;
      document.body.classList.toggle('layout-mode', layoutOn);
      $('#layoutToggle').setAttribute('aria-pressed', String(layoutOn));
      $('#layoutToggle').textContent = layoutOn ? 'Done moving' : 'Move things on the card';
      $('#layoutTools').hidden = !layoutOn;
      if (!layoutOn) layoutSel = null;
      paintLayoutSel();
    });

    ['frontCard', 'backCard'].forEach((id) => {
      const root = document.getElementById(id);
      const which = id === 'frontCard' ? 'front' : 'back';
      root.addEventListener('pointerdown', (e) => {
        if (!layoutOn) return;
        const el = e.target.closest('[data-el]');
        if (!el) { layoutSel = null; paintLayoutSel(); return; }
        e.preventDefault();
        layoutSel = { card: which, key: el.dataset.el };
        paintLayoutSel();
        const en = layoutEntry(layoutSel.key);
        const k = root.getBoundingClientRect().width / (root.offsetWidth || 1) || 1;
        layoutDrag = { pid: e.pointerId, x: e.clientX, y: e.clientY, dx: en.dx, dy: en.dy, k };
        root.setPointerCapture(e.pointerId);
      });
      root.addEventListener('pointermove', (e) => {
        if (!layoutDrag || layoutDrag.pid !== e.pointerId || !layoutSel) return;
        let dx = layoutDrag.dx + (e.clientX - layoutDrag.x) / layoutDrag.k;
        let dy = layoutDrag.dy + (e.clientY - layoutDrag.y) / layoutDrag.k;
        if (Math.abs(dx) < 4) dx = 0;
        setLayout(layoutSel.key, { dx, dy });
        repaintLayout();
      });
      const end = (e) => {
        if (layoutDrag && layoutDrag.pid === e.pointerId) {
          layoutDrag = null;
          dirtySinceSave = true;
          scheduleDraftSave();
          queueBake();
        }
      };
      root.addEventListener('pointerup', end);
      root.addEventListener('pointercancel', end);
    });

    $('#elScale').addEventListener('input', (e) => {
      if (!layoutSel) return;
      setLayout(layoutSel.key, { s: Number(e.target.value) / 100 });
      repaintLayout();
    });
    $('#elScale').addEventListener('change', () => { dirtySinceSave = true; scheduleDraftSave(); queueBake(); });
    $('#elReset').addEventListener('click', () => {
      if (!layoutSel) return;
      delete layoutMap()[layoutSel.key];
      repaintLayout(); paintLayoutSel(); dirtySinceSave = true; scheduleDraftSave(); queueBake();
    });
    $('#elResetAll').addEventListener('click', () => {
      state.layout = {}; layoutSel = null; repaintLayout(); paintLayoutSel();
      dirtySinceSave = true; scheduleDraftSave(); queueBake();
    });
    $('#nameFit').addEventListener('change', (e) => {
      state.nameFit = e.target.checked;
      dirtySinceSave = true; scheduleDraftSave(); renderPreview();
    });

    document.addEventListener('keydown', (e) => {
      if (!layoutOn || !layoutSel || !e.key.startsWith('Arrow')) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target.tagName || '').toUpperCase())) return;
      e.preventDefault();
      const step = e.shiftKey ? 10 : 1, en = layoutEntry(layoutSel.key);
      setLayout(layoutSel.key, {
        dx: en.dx + (e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0),
        dy: en.dy + (e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0)
      });
      repaintLayout(); dirtySinceSave = true; scheduleDraftSave();
    });
  }

  // ---- High-res Export Helpers ----
  async function exportElementCanvas(el, avatarData, scale = 4) {
    const av = el.querySelector('.avatar');
    let prevSrc = null;
    const hadSel = $$('.el-selected', el);
    hadSel.forEach((x) => x.classList.remove('el-selected'));
    if (av && avatarData) {
      try {
        const px = innerAvatarPx(av);
        if (px) {
          const url = await window.ImageUtils.bakeAvatar(
            avatarData.src || window.PLACEHOLDER_AVATAR,
            avatarData.src ? (avatarData.zoom ?? 100) : 100,
            avatarData.src ? (avatarData.posX ?? 50) : 50,
            avatarData.src ? (avatarData.posY ?? 32) : 50,
            px * scale
          );
          const old = av.querySelector('img.av-img');
          prevSrc = old ? old.src : null;
          await putAvatarImg(av, url);
        }
      } catch (_) { prevSrc = null; }
    }
    try {
      return await window.withFlatTilt(() => window.html2canvas(el, { scale, useCORS: true, backgroundColor: '#ffffff', logging: false }));
    } finally {
      hadSel.forEach((x) => x.classList.add('el-selected'));
      if (av && prevSrc) putAvatarImg(av, prevSrc);
    }
  }

  function downloadBlob(blob, filename) {
    const u = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000);
  }

  async function downloadRowSide(row, side) {
    const st = rowToState(row);
    const prevThemeHref = $('#cardThemeLink').href;
    applyTheme(st.theme);
    const stage = document.createElement('div');
    stage.style.cssText = 'position:fixed;left:-9999px;top:0;display:flex;gap:12px';
    stage.innerHTML = `<div class="id-card" id="xf"></div><div class="id-card card-back" id="xb"></div>`;
    document.body.appendChild(stage);
    try {
      window.mountCard(stage.querySelector('#xf'), stage.querySelector('#xb'), stateToCardData(st));
      await new Promise((res) => setTimeout(res, 90));
      const target = stage.querySelector(side === 'back' ? '#xb' : '#xf');
      const canvas = await exportElementCanvas(target, side === 'front' ? { src: st.avatar, zoom: st.avatarZoom, posX: st.avatarPosX, posY: st.avatarPosY } : null, 4);
      const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
      downloadBlob(blob, `${slugify(st.fullName)}-${side}.png`);
    } finally {
      stage.remove();
      $('#cardThemeLink').href = prevThemeHref;
    }
  }

  // ---- Save to Supabase ----
  async function saveCurrentCard() {
    readFormIntoState();
    if (!state.fullName.trim()) {
      showToast('Add a full name before saving.', true);
      $('#fullName').focus();
      return;
    }
    const btn = $('#saveBtn');
    const prev = btn.innerHTML;
    btn.disabled = true; btn.textContent = 'Saving…';
    try {
      const sb = idp.getClient();
      if (pendingAvatarBlob) {
        const path = `avatars/${Date.now()}-${slugify(state.fullName)}.jpg`;
        const { error: upErr } = await sb.storage.from(idp.bucket).upload(path, pendingAvatarBlob, { contentType: 'image/jpeg', upsert: false });
        if (upErr) throw upErr;
        state.avatarPath = path;
        pendingAvatarBlob = null;
      }
      const cardData = {
        layout: state.layout || {},
        nameFit: state.nameFit !== false,
        domainOther: state.domainOther || '',
        orgLogo: (state.logo && state.logo.length < 180000) ? state.logo : null
      };
      const payload = {
        full_name: state.fullName.trim(),
        front_role: state.frontRole.trim(),
        department: state.department.trim(),
        back_title: state.backTitle.trim(),
        node: state.node.trim(),
        term: state.term.trim(),
        access_badge: state.accessBadge.trim() || 'MEMBER',
        org_name: state.orgName.trim() || 'GDG on Campus',
        org_subline: state.orgSubline.trim(),
        mission_line: state.missionLine.trim(),
        return_address: state.returnAddress.trim(),
        theme: state.theme,
        domains: state.domains,
        github: state.github.trim(),
        linkedin: state.linkedin.trim(),
        discord: state.discord.trim(),
        email: (state.email || '').trim(),
        profile_url: state.profileUrl.trim(),
        avatar_path: state.avatarPath,
        avatar_zoom: Math.round(Number(state.avatarZoom) || 100),
        avatar_pos_x: Math.round(Number(state.avatarPosX) ?? 50),
        avatar_pos_y: Math.round(Number(state.avatarPosY) ?? 32),
        card_data: cardData,
        updated_at: new Date().toISOString()
      };
      if (state.id) {
        const { error } = await sb.from('id_cards').update(payload).eq('id', state.id);
        if (error) throw error;
        await idp.logAction('update', payload.full_name);
      } else {
        const { data, error } = await sb.from('id_cards').insert(payload).select('id').single();
        if (error) throw error;
        state.id = data.id;
        await idp.logAction('create', payload.full_name);
      }
      dirtySinceSave = false;
      clearDraft();
      $('#draftBanner').style.display = 'none';
      $('#pageTitle').textContent = 'Editing: ' + payload.full_name;
      showToast('Saved privately to Supabase');
      await loadAll({ stayOnTab: true });
    } catch (err) {
      showToast('NOT SAVED — ' + (err?.message || 'error'), true);
    } finally {
      btn.disabled = false; btn.innerHTML = prev;
    }
  }

  // ---- Load from Supabase ----
  async function loadAll(opts = {}) {
    const sb = idp.getClient();
    const { data, error } = await sb.from('id_cards').select('*').order('updated_at', { ascending: false });
    if (error) {
      if (/does not exist|relation|schema cache/i.test(error.message || '')) {
        setSync('Setup needed', 'warn');
        setBanner(`<b>One-time database setup required:</b> Run <code>supabase/migrations/20261228150000_id_card_portal.sql</code> in Supabase SQL Editor, then refresh.`);
        cards = [];
        renderDashboard();
        return;
      }
      setSync('Offline / error', 'err');
      setBanner(`Could not load ID cards: ${esc(error.message || 'error')}`, true);
      return;
    }
    cards = data || [];
    const paths = cards.map((c) => c.avatar_path).filter(Boolean);
    if (paths.length) avatarUrls = await idp.signMany(paths);
    setBanner('');
    setSync(`Supabase · ${cards.length} card${cards.length === 1 ? '' : 's'}`, '');

    if (!team.length) {
      try {
        const tr = await sb.from('public_team_list').select('full_name,role,department,photo_url,email').order('sort_order');
        if (!tr.error && Array.isArray(tr.data) && tr.data.length) {
          team = tr.data;
          $('#teamPrefillBox').hidden = false;
          $('#teamPick').innerHTML = `<option value="">Choose a team member…</option>` +
            team.map((m, i) => `<option value="${i}">${esc(m.full_name)} — ${esc(m.role || m.department || '')}</option>`).join('');
        }
      } catch (_) {}
    }

    if (opts.stayOnTab) {
      if (currentTab === 'dashboard') renderDashboard();
      else if (currentTab === 'gallery') renderGallery();
      else {
        const badge = $('#navBadge');
        if (badge) { badge.textContent = String(cards.length); badge.style.display = cards.length > 0 ? 'inline-block' : 'none'; }
      }
    } else {
      renderDashboard();
      if (currentTab === 'gallery') renderGallery();
    }
  }

  // ---- Wire Events ----
  function wire() {
    $$('.nav-link[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.tab === 'create' && currentTab !== 'create') {
          switchTab('create', { keepState: true });
        } else {
          switchTab(btn.dataset.tab);
        }
      });
    });
    $('#dashCreateBtn').onclick = startNewCard;
    $('#welcomeStartBtn').onclick = startNewCard;
    $('#galNewBtn').onclick = startNewCard;
    $('#newBtn').onclick = startNewCard;
    $('#saveBtn').onclick = saveCurrentCard;

    FIELD_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', scheduleRender);
    });
    $('#domainOther').addEventListener('input', scheduleRender);

    $('#teamPick').addEventListener('change', (e) => {
      const m = team[Number(e.target.value)];
      if (!m) return;
      state.fullName = m.full_name || '';
      state.frontRole = m.role || 'Member';
      state.department = m.department || '';
      state.email = m.email || '';
      if (m.photo_url) { state.avatar = m.photo_url; pendingAvatarBlob = null; }
      fillFormFromState();
      renderPreview();
      dirtySinceSave = true;
      showToast(`Filled from Team Directory: ${state.fullName}`);
    });

    $('#avatarUpload').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const res = await window.ImageUtils.shrinkFile(f, 1600, { alpha: false });
        state.avatar = res.dataUrl;
        state.avatarZoom = 100; state.avatarPosX = 50; state.avatarPosY = 32;
        $('#avatarZoom').value = 100; $('#avatarPosX').value = 50; $('#avatarPosY').value = 32;
        $('#avatarAdjustField').style.display = 'block';
        pendingAvatarBlob = await (await fetch(res.dataUrl)).blob();
        renderPreview();
        dirtySinceSave = true;
        scheduleDraftSave();
      } catch (_) {
        showToast('That image could not be read. Please use a JPG or PNG.', true);
      }
    });

    $('#logoUpload').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const res = await window.ImageUtils.shrinkFile(f, 600, { alpha: true });
        state.logo = res.dataUrl;
        renderPreview();
        dirtySinceSave = true;
        scheduleDraftSave();
      } catch (_) {
        showToast('Logo could not be read.', true);
      }
    });

    ['avatarZoom', 'avatarPosX', 'avatarPosY'].forEach((id) => {
      document.getElementById(id).addEventListener('input', (e) => {
        state[id] = Number(e.target.value);
        renderPreview();
        dirtySinceSave = true;
        scheduleDraftSave();
      });
    });

    $$('.dl-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const side = btn.dataset.side;
        const target = document.getElementById(btn.dataset.target);
        const orig = btn.innerHTML;
        btn.disabled = true; btn.textContent = 'Rendering…';
        try {
          const canvas = await exportElementCanvas(target, side === 'front' ? { src: state.avatar, zoom: state.avatarZoom, posX: state.avatarPosX, posY: state.avatarPosY } : null, 4);
          const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
          downloadBlob(blob, `${slugify(state.fullName || 'id-card')}-${side}.png`);
        } catch (err) {
          showToast('Export failed — ' + (err?.message || 'error'), true);
        } finally {
          btn.disabled = false; btn.innerHTML = orig;
        }
      });
    });

    $('#expPdfBtn').addEventListener('click', async () => {
      const btn = $('#expPdfBtn'), orig = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Building PDF…';
      try {
        const cf = await exportElementCanvas($('#frontCard'), { src: state.avatar, zoom: state.avatarZoom, posX: state.avatarPosX, posY: state.avatarPosY }, 4);
        const cb = await exportElementCanvas($('#backCard'), null, 4);
        const pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'mm', format: [54, 86] });
        pdf.addImage(cf.toDataURL('image/png'), 'PNG', 0, 0, 54, 86);
        pdf.addPage([54, 86], 'portrait');
        pdf.addImage(cb.toDataURL('image/png'), 'PNG', 0, 0, 54, 86);
        pdf.save(`${slugify(state.fullName || 'id-card')}.pdf`);
        await idp.logAction('export_pdf', state.fullName || 'Untitled');
        showToast('Downloaded print PDF (54 × 86 mm)');
      } catch (err) {
        showToast('PDF failed — ' + (err?.message || 'error'), true);
      } finally {
        btn.disabled = false; btn.innerHTML = orig;
      }
    });

    $('#searchInput').addEventListener('input', renderGallery);
    $('#sortSelect').addEventListener('change', renderGallery);

    $('#zipAllBtn').addEventListener('click', async () => {
      if (!cards.length) return showToast('No cards to export.', true);
      const btn = $('#zipAllBtn'), orig = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Building ZIP…';
      const prevHref = $('#cardThemeLink').href;
      try {
        const zip = new window.JSZip();
        const stage = document.createElement('div');
        stage.style.cssText = 'position:fixed;left:-9999px;top:0;display:flex;gap:12px';
        document.body.appendChild(stage);
        for (const r of cards) {
          const st = rowToState(r);
          applyTheme(st.theme);
          stage.innerHTML = `<div class="id-card" id="zf"></div><div class="id-card card-back" id="zb"></div>`;
          window.mountCard(stage.querySelector('#zf'), stage.querySelector('#zb'), stateToCardData(st));
          await new Promise((res) => setTimeout(res, 70));
          const cf = await exportElementCanvas(stage.querySelector('#zf'), { src: st.avatar, zoom: st.avatarZoom, posX: st.avatarPosX, posY: st.avatarPosY }, 3);
          const cb = await exportElementCanvas(stage.querySelector('#zb'), null, 3);
          const slug = slugify(st.fullName || r.id);
          zip.file(`${slug}-front.png`, await new Promise((res) => cf.toBlob(res, 'image/png')));
          zip.file(`${slug}-back.png`, await new Promise((res) => cb.toBlob(res, 'image/png')));
        }
        stage.remove();
        downloadBlob(await zip.generateAsync({ type: 'blob' }), 'gdg-sru-id-cards.zip');
        await idp.logAction('export_zip', `${cards.length} cards`);
        showToast(`Exported ${cards.length} cards (.zip)`);
      } catch (err) {
        showToast('ZIP export failed — ' + (err?.message || 'error'), true);
      } finally {
        $('#cardThemeLink').href = prevHref;
        btn.disabled = false; btn.innerHTML = orig;
      }
    });

    $('#backupBtn').addEventListener('click', () => {
      const payload = JSON.stringify({ exported_at: new Date().toISOString(), count: cards.length, cards }, null, 2);
      downloadBlob(new Blob([payload], { type: 'application/json' }), 'gdg-sru-id-cards-backup.json');
      showToast('Downloaded JSON backup');
    });

    $('#restoreBtn').addEventListener('click', () => $('#restoreFile').click());
    $('#restoreFile').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const json = JSON.parse(await file.text());
        const list = Array.isArray(json) ? json : (Array.isArray(json.cards) ? json.cards : []);
        if (!list.length) throw new Error('No cards found in backup file.');
        const sb = idp.getClient();
        let imported = 0;
        for (const raw of list) {
          const clean = {
            full_name: raw.full_name || raw.fullName || '',
            front_role: raw.front_role || raw.frontRole || '',
            department: raw.department || '',
            back_title: raw.back_title || raw.backTitle || 'Core Team',
            node: raw.node || 'SR University',
            term: raw.term || '2026',
            access_badge: raw.access_badge || raw.accessBadge || 'MEMBER',
            org_name: raw.org_name || raw.orgName || 'GDG on Campus',
            org_subline: raw.org_subline || raw.orgSubline || 'SR University',
            mission_line: raw.mission_line || raw.missionLine || '#GDGOnCampus',
            return_address: raw.return_address || raw.returnAddress || 'gdg@sru.edu.in · gdgsru.pages.dev',
            theme: raw.theme || 'gdg-on-campus',
            domains: Array.isArray(raw.domains) ? raw.domains : ['web', 'android', 'cloud', 'aiml'],
            github: raw.github || '',
            linkedin: raw.linkedin || '',
            discord: raw.discord || '',
            email: raw.email || '',
            profile_url: raw.profile_url || raw.profileUrl || 'https://gdgsru.pages.dev',
            avatar_zoom: Number(raw.avatar_zoom || raw.avatarZoom || 100),
            avatar_pos_x: Number(raw.avatar_pos_x ?? raw.avatarPosX ?? 50),
            avatar_pos_y: Number(raw.avatar_pos_y ?? raw.avatarPosY ?? 32),
            card_data: (raw.card_data && typeof raw.card_data === 'object') ? raw.card_data : {}
          };
          if (!clean.full_name) continue;
          const { error } = await sb.from('id_cards').insert(clean);
          if (!error) imported++;
        }
        await idp.logAction('restore', `${imported} cards`);
        showToast(`Restored ${imported} card(s)`);
        await loadAll();
      } catch (err) {
        showToast('Restore failed — ' + (err?.message || 'error'), true);
      } finally {
        e.target.value = '';
      }
    });

    $('#clearAllBtn').addEventListener('click', async () => {
      if (!cards.length) return;
      if (!confirm(`Delete ALL ${cards.length} saved cards from Supabase? This cannot be undone.`)) return;
      const sb = idp.getClient();
      const paths = cards.map((c) => c.avatar_path).filter(Boolean);
      if (paths.length) await sb.storage.from(idp.bucket).remove(paths).catch(() => {});
      const { error } = await sb.from('id_cards').delete().in('id', cards.map((c) => c.id));
      if (error) return showToast('Clear failed — ' + error.message, true);
      await idp.logAction('clear', `${cards.length} cards`);
      showToast('All cards cleared');
      await loadAll();
    });

    $('#discardDraftBtn').addEventListener('click', () => {
      clearDraft();
      $('#draftBanner').style.display = 'none';
      state = cloneState(DEFAULT_DATA);
      dirtySinceSave = false;
      fillFormFromState();
      renderPreview();
    });

    bindLayoutEditor();

    window.addEventListener('beforeunload', (e) => {
      if (!dirtySinceSave) return;
      e.preventDefault();
      e.returnValue = '';
    });
  }

  // ---- Boot ----
  (async () => {
    try {
      const user = await idp.ready;
      $('#navUserLine').innerHTML = `<strong>${esc(user.name || 'Authorized')}</strong>${esc(user.email || '')}`;
    } catch (_) {
      return;
    }

    wire();
    renderThemePicker();
    renderDomainChecklist();
    await loadAll();

    // Check local unsaved draft
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        if (draft?.data?.fullName && !draft.editId) {
          state = { ...cloneState(DEFAULT_DATA), ...draft.data, id: null };
          $('#draftBanner').style.display = 'flex';
        }
      }
    } catch (_) {}
  })();
})();
