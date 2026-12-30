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
    'returnTitle', 'returnLine1', 'returnLine2',
    'codeVar', 'codeKey1', 'codeKey2', 'scanText',
    'profileUrl', 'github', 'linkedin', 'discord'
  ];

  const SHOW_FLAGS = [
    ['showCode', 'hideCode'],
    ['showBadge', 'hideBadge'],
    ['showQr', 'hideQr'],
    ['showDomains', 'hideDomains'],
    ['showSocial', 'hideSocial'],
    ['showReturn', 'hideReturn'],
    ['showBarcode', 'hideBarcode']
  ];

  const EL_TO_INPUT = {
    header: 'logoUpload', avatar: 'avatarUpload', name: 'fullName', role: 'frontRole',
    code: 'codeVar',
    'b-role': 'backTitle', 'b-dept': 'department', 'b-badge': 'accessBadge',
    'b-qr': 'profileUrl', 'b-scan': 'scanText', 'b-domains': 'domainChecklist',
    'b-social': 'github', 'b-return': 'returnLine1'
  };

  const EL_LABELS = {
    header: 'Logo and organization', avatar: 'Photo', name: 'Name', role: 'Role', code: 'Code block', footer: 'Tagline',
    'b-role': 'Back title', 'b-dept': 'Back subtitle', 'b-badge': 'Access badge', 'b-qr': 'QR code', 'b-scan': 'Scan text',
    'b-domains': 'Skill pills', 'b-social': 'Social links', 'b-return': 'Return address'
  };

  const DRAFT_KEY = 'gdg_id_studio_draft_v1';
  const ORG_KEY = 'gdg_id_studio_org_v1';
  const DEFAULT_COLORS = ['#4285F4', '#EA4335', '#F9AB00', '#34A853'];

  const FIXED_ORG_NAME = 'Google Developer Group';
  const FIXED_SUBLINE = 'On Campus • SR University';
  const FIXED_TAGLINE = 'CONNECT • LEARN • GROW';

  const DEFAULT_ORG = {
    appName: 'ID Card Studio',
    orgName: FIXED_ORG_NAME,
    orgSubline: FIXED_SUBLINE,
    missionLine: FIXED_TAGLINE,
    returnLine1: 'gdg@sru.edu.in',
    returnLine2: 'gdgsru.pages.dev',
    orgLogo: null,
    brandColors: DEFAULT_COLORS.slice()
  };

  let orgSettings = { ...DEFAULT_ORG };
  try {
    const savedOrg = JSON.parse(localStorage.getItem(ORG_KEY) || 'null');
    if (savedOrg && typeof savedOrg === 'object') orgSettings = { ...DEFAULT_ORG, ...savedOrg };
  } catch (_) {}

  const DEFAULT_DATA = {
    id: null,
    fullName: '',
    frontRole: 'Member',
    backTitle: 'Team Member',
    department: 'Engineering',
    term: '2026',
    node: 'SR University',
    accessBadge: 'MEMBER',
    orgName: FIXED_ORG_NAME,
    orgSubline: FIXED_SUBLINE,
    missionLine: FIXED_TAGLINE,
    returnTitle: 'If Found, Please Return To:',
    returnLine1: 'gdg@sru.edu.in',
    returnLine2: 'gdgsru.pages.dev',
    codeVar: 'core',
    codeKey1: 'node',
    codeKey2: 'term',
    scanText: 'SCAN_TO_CONNECT',
    hideCode: false,
    hideFooter: false,
    hideBadge: false,
    hideQr: false,
    hideDomains: false,
    hideSocial: false,
    hideReturn: false,
    hideBarcode: false,
    customColors: null,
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

  function freshWithOrg() {
    return {
      ...cloneState(DEFAULT_DATA),
      orgName: orgSettings.orgName ?? DEFAULT_ORG.orgName,
      orgSubline: orgSettings.orgSubline ?? DEFAULT_ORG.orgSubline,
      missionLine: orgSettings.missionLine ?? DEFAULT_ORG.missionLine,
      returnLine1: orgSettings.returnLine1 ?? DEFAULT_ORG.returnLine1,
      returnLine2: orgSettings.returnLine2 ?? DEFAULT_ORG.returnLine2,
      logo: orgSettings.orgLogo || null
    };
  }

  function rowToState(r) {
    const extra = (r.card_data && typeof r.card_data === 'object') ? r.card_data : {};
    const [sp1, sp2] = splitReturn(r.return_address);
    return {
      ...DEFAULT_DATA,
      id: r.id,
      fullName: r.full_name || '',
      frontRole: r.front_role || 'Member',
      backTitle: r.back_title || 'Team Member',
      department: r.department || '',
      term: r.term || '2026',
      node: r.node || 'SR University',
      accessBadge: r.access_badge !== undefined && r.access_badge !== null ? r.access_badge : 'MEMBER',
      orgName: r.org_name !== undefined && r.org_name !== null ? r.org_name : (orgSettings.orgName || 'GDG on Campus'),
      orgSubline: r.org_subline !== undefined && r.org_subline !== null ? r.org_subline : '',
      missionLine: r.mission_line !== undefined && r.mission_line !== null ? r.mission_line : '',
      returnTitle: extra.returnTitle !== undefined ? extra.returnTitle : 'If Found, Please Return To:',
      returnLine1: extra.returnLine1 !== undefined ? extra.returnLine1 : sp1,
      returnLine2: extra.returnLine2 !== undefined ? extra.returnLine2 : sp2,
      codeVar: extra.codeVar || 'core',
      codeKey1: extra.codeKey1 || 'node',
      codeKey2: extra.codeKey2 || 'term',
      scanText: extra.scanText !== undefined ? extra.scanText : 'SCAN_TO_CONNECT',
      hideCode: !!extra.hideCode,
      hideFooter: !!extra.hideFooter,
      hideBadge: !!extra.hideBadge,
      hideQr: !!extra.hideQr,
      hideDomains: !!extra.hideDomains,
      hideSocial: !!extra.hideSocial,
      hideReturn: !!extra.hideReturn,
      hideBarcode: !!extra.hideBarcode,
      customColors: Array.isArray(extra.customColors) && extra.customColors.length === 4 ? extra.customColors : null,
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
      logo: extra.orgLogo !== undefined ? extra.orgLogo : (orgSettings.orgLogo || null),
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
    const colors = Array.isArray(st.customColors) && st.customColors.length === 4
      ? st.customColors
      : (st.theme === 'classic' && Array.isArray(orgSettings.brandColors) && orgSettings.brandColors.length === 4
          ? orgSettings.brandColors
          : null);
    return {
      orgName: st.orgName !== undefined ? st.orgName : 'GDG on Campus',
      orgSubline: st.orgSubline || '',
      missionLine: st.missionLine || '',
      returnTitle: st.returnTitle !== undefined ? st.returnTitle : 'If Found, Please Return To:',
      returnLine1: st.returnLine1 || '',
      returnLine2: st.returnLine2 || '',
      codeVar: st.codeVar || 'core',
      codeKey1: st.codeKey1 || 'node',
      codeKey2: st.codeKey2 || 'term',
      scanText: st.scanText !== undefined ? st.scanText : 'SCAN_TO_CONNECT',
      hideCode: !!st.hideCode,
      hideFooter: !!st.hideFooter,
      hideBadge: !!st.hideBadge,
      hideQr: !!st.hideQr,
      hideDomains: !!st.hideDomains,
      hideSocial: !!st.hideSocial,
      hideReturn: !!st.hideReturn,
      hideBarcode: !!st.hideBarcode,
      customColors: colors,
      fullName: st.fullName || 'Member Name',
      frontRole: st.frontRole || 'Member',
      node: st.node || '',
      term: st.term || '',
      backTitle: st.backTitle || '',
      department: st.department || '',
      accessBadge: st.accessBadge !== undefined ? st.accessBadge : 'MEMBER',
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
    ['dashboard', 'create', 'gallery', 'log', 'settings'].forEach((t) => {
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
    } else if (tab === 'settings') {
      fillSettingsForm();
      renderSettingsPreview();
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  // ---- Organization Settings ----
  function applyAppName() {
    const name = orgSettings.appName || 'ID Card Studio';
    const lbl = $('.brand-label');
    if (lbl) lbl.textContent = name;
    document.title = `${name} · GDG SRU`;
  }

  function fillSettingsForm() {
    $('#setAppName').value = orgSettings.appName || 'ID Card Studio';
    $('#setReturnLine1').value = orgSettings.returnLine1 || '';
    $('#setReturnLine2').value = orgSettings.returnLine2 || '';
    const colors = Array.isArray(orgSettings.brandColors) && orgSettings.brandColors.length === 4 ? orgSettings.brandColors : DEFAULT_COLORS;
    colors.forEach((c, i) => { const el = $(`#brandColor${i}`); if (el) el.value = c; });
    const hasLogo = !!orgSettings.orgLogo;
    $('#setCurrentLogoField').hidden = !hasLogo;
    if (hasLogo) $('#setCurrentLogoPreview').src = orgSettings.orgLogo;
  }

  function renderSettingsPreview() {
    const f = $('#settingsPreviewFront'), b = $('#settingsPreviewBack');
    if (!f || !b) return;
    applyTheme('classic');
    const colors = [0, 1, 2, 3].map((i) => $(`#brandColor${i}`)?.value || DEFAULT_COLORS[i]);
    window.mountCard(f, b, {
      fullName: 'Preview Member',
      frontRole: 'Member',
      node: 'SRU-01',
      term: '2026',
      logo: orgSettings.orgLogo || null,
      customColors: colors,
      domains: ['web', 'android', 'cloud', 'aiml']
    });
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
        .from('audit_logs')
        .select('action,record_id,actor_id,created_at')
        .eq('table_name', 'id_cards')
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
    state = freshWithOrg();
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
    SHOW_FLAGS.forEach(([cid, key]) => {
      const cb = document.getElementById(cid);
      if (cb) cb.checked = !state[key];
    });
    const colors = Array.isArray(state.customColors) && state.customColors.length === 4 ? state.customColors : DEFAULT_COLORS;
    colors.forEach((c, i) => { const el = document.getElementById(`cardColor${i}`); if (el) el.value = c; });
    $('#avatarZoom').value = state.avatarZoom ?? 100;
    $('#avatarPosX').value = state.avatarPosX ?? 50;
    $('#avatarPosY').value = state.avatarPosY ?? 32;
    $('#avatarAdjustField').style.display = state.avatar ? 'block' : 'none';
    $('#removeAvatarBtn').hidden = !state.avatar;
    $('#removeCardLogoBtn').hidden = !state.logo;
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
    SHOW_FLAGS.forEach(([cid, key]) => {
      const cb = document.getElementById(cid);
      if (cb) state[key] = !cb.checked;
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
      if (document.fonts?.ready) await document.fonts.ready;
      const imgs = [...el.querySelectorAll('img')];
      await Promise.all(imgs.map((img) => {
        if (img.complete && img.naturalWidth > 0) return img.decode ? img.decode().catch(() => {}) : Promise.resolve();
        return new Promise((res) => {
          const done = () => res();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
          setTimeout(done, 2500);
        });
      }));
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
      const prevAvatarPath = state.id ? (cards.find((x) => x.id === state.id)?.avatar_path || null) : null;
      const cardData = {
        layout: state.layout || {},
        nameFit: state.nameFit !== false,
        domainOther: state.domainOther || '',
        orgLogo: (state.logo && state.logo.length < 180000) ? state.logo : null,
        returnTitle: state.returnTitle !== undefined ? state.returnTitle : 'If Found, Please Return To:',
        returnLine1: state.returnLine1.trim(),
        returnLine2: state.returnLine2.trim(),
        codeVar: state.codeVar.trim() || 'core',
        codeKey1: state.codeKey1.trim() || 'node',
        codeKey2: state.codeKey2.trim() || 'term',
        scanText: state.scanText !== undefined ? state.scanText.trim() : 'SCAN_TO_CONNECT',
        hideCode: !!state.hideCode,
        hideFooter: !!state.hideFooter,
        hideBadge: !!state.hideBadge,
        hideQr: !!state.hideQr,
        hideDomains: !!state.hideDomains,
        hideSocial: !!state.hideSocial,
        hideReturn: !!state.hideReturn,
        hideBarcode: !!state.hideBarcode,
        customColors: Array.isArray(state.customColors) && state.customColors.length === 4 ? state.customColors : null
      };
      const joinedReturn = [state.returnLine1.trim(), state.returnLine2.trim()].filter(Boolean).join(' · ');
      const payload = {
        full_name: state.fullName.trim(),
        front_role: state.frontRole.trim(),
        department: state.department.trim(),
        back_title: state.backTitle.trim(),
        node: state.node.trim(),
        term: state.term.trim(),
        access_badge: state.accessBadge.trim(),
        org_name: FIXED_ORG_NAME,
        org_subline: FIXED_SUBLINE,
        mission_line: FIXED_TAGLINE,
        return_address: joinedReturn,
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
        if (prevAvatarPath && prevAvatarPath !== payload.avatar_path) {
          const { count, error: cntErr } = await sb.from('id_cards').select('id', { count: 'exact', head: true }).eq('avatar_path', prevAvatarPath);
          if (!cntErr && count === 0) await sb.storage.from(idp.bucket).remove([prevAvatarPath]).catch(() => {});
        }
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
        const tr = await sb.from('public_team_list').select('name,role,department,photo_url,social_links').order('sort_order');
        if (!tr.error && Array.isArray(tr.data) && tr.data.length) {
          team = tr.data.map((m) => ({ ...m, full_name: m.name || '' }));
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
    SHOW_FLAGS.forEach(([cid]) => {
      const cb = document.getElementById(cid);
      if (cb) cb.addEventListener('change', scheduleRender);
    });
    $('#domainOther').addEventListener('input', scheduleRender);

    [0, 1, 2, 3].forEach((i) => {
      const el = document.getElementById(`cardColor${i}`);
      if (!el) return;
      el.addEventListener('input', () => {
        state.customColors = [0, 1, 2, 3].map((j) => document.getElementById(`cardColor${j}`).value);
        dirtySinceSave = true;
        renderPreview();
        scheduleDraftSave();
      });
    });
    $('#resetCardColorsBtn').addEventListener('click', () => {
      state.customColors = null;
      DEFAULT_COLORS.forEach((c, i) => { document.getElementById(`cardColor${i}`).value = c; });
      dirtySinceSave = true;
      renderPreview();
      scheduleDraftSave();
    });

    // Double-click any card element on preview (when not in drag mode) to jump to its input field
    ['frontCard', 'backCard'].forEach((cid) => {
      document.getElementById(cid).addEventListener('dblclick', (e) => {
        if (layoutOn) return;
        const el = e.target.closest('[data-el]');
        if (!el) return;
        const targetId = EL_TO_INPUT[el.dataset.el];
        const inp = targetId ? document.getElementById(targetId) : null;
        if (!inp) return;
        inp.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(() => { inp.focus?.(); inp.select?.(); }, 180);
      });
    });

    // Organization settings tab events
    ['setAppName', 'setReturnLine1', 'setReturnLine2',
     'brandColor0', 'brandColor1', 'brandColor2', 'brandColor3'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', renderSettingsPreview);
    });
    $('#setOrgLogoUpload').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const res = await window.ImageUtils.shrinkFile(f, 600, { alpha: true });
        orgSettings.orgLogo = res.dataUrl;
        $('#setCurrentLogoField').hidden = false;
        $('#setCurrentLogoPreview').src = res.dataUrl;
        renderSettingsPreview();
      } catch (_) { showToast('Logo could not be read.', true); }
    });
    $('#setRemoveLogoBtn').addEventListener('click', () => {
      orgSettings.orgLogo = null;
      $('#setCurrentLogoField').hidden = true;
      $('#setOrgLogoUpload').value = '';
      renderSettingsPreview();
    });
    $('#saveSettingsBtn').addEventListener('click', () => {
      orgSettings = {
        appName: $('#setAppName').value.trim() || 'ID Card Studio',
        orgName: FIXED_ORG_NAME,
        orgSubline: FIXED_SUBLINE,
        missionLine: FIXED_TAGLINE,
        returnLine1: $('#setReturnLine1').value.trim(),
        returnLine2: $('#setReturnLine2').value.trim(),
        orgLogo: orgSettings.orgLogo || null,
        brandColors: [0, 1, 2, 3].map((i) => $(`#brandColor${i}`).value)
      };
      try { localStorage.setItem(ORG_KEY, JSON.stringify(orgSettings)); } catch (_) {}
      applyAppName();
      showToast('Organization defaults saved');
    });
    $('#applyOrgToCardBtn').addEventListener('click', () => {
      state.returnLine1 = $('#setReturnLine1').value.trim();
      state.returnLine2 = $('#setReturnLine2').value.trim();
      state.logo = orgSettings.orgLogo || null;
      dirtySinceSave = true;
      switchTab('create', { keepState: true });
      showToast('Applied organization defaults to card');
    });

    $('#teamPick').addEventListener('change', (e) => {
      const m = team[Number(e.target.value)];
      if (!m) return;
      state.fullName = m.full_name || '';
      state.frontRole = m.role || 'Member';
      state.department = m.department || '';
      state.email = m.email || '';
      if (m.photo_url) { state.avatar = m.photo_url; state.avatarPath = null; pendingAvatarBlob = null; }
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
        $('#removeAvatarBtn').hidden = false;
        renderPreview();
        dirtySinceSave = true;
        scheduleDraftSave();
      } catch (_) {
        showToast('That image could not be read. Please use a JPG or PNG.', true);
      }
    });

    $('#removeAvatarBtn').addEventListener('click', () => {
      state.avatar = null;
      state.avatarPath = null;
      pendingAvatarBlob = null;
      $('#avatarUpload').value = '';
      $('#avatarAdjustField').style.display = 'none';
      $('#removeAvatarBtn').hidden = true;
      renderPreview();
      dirtySinceSave = true;
      scheduleDraftSave();
    });

    $('#logoUpload').addEventListener('change', async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      try {
        const res = await window.ImageUtils.shrinkFile(f, 600, { alpha: true });
        state.logo = res.dataUrl;
        $('#removeCardLogoBtn').hidden = false;
        renderPreview();
        dirtySinceSave = true;
        scheduleDraftSave();
      } catch (_) {
        showToast('Logo could not be read.', true);
      }
    });

    $('#removeCardLogoBtn').addEventListener('click', () => {
      state.logo = null;
      $('#logoUpload').value = '';
      $('#removeCardLogoBtn').hidden = true;
      renderPreview();
      dirtySinceSave = true;
      scheduleDraftSave();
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
        const usedSlugs = new Set();
        const stage = document.createElement('div');
        stage.style.cssText = 'position:fixed;left:-9999px;top:0;display:flex;gap:12px';
        document.body.appendChild(stage);
        for (const r of cards) {
          const st = rowToState(r);
          applyTheme(st.theme);
          const themeLink = $('#cardThemeLink');
          if (themeLink) {
            await new Promise((res) => {
              let settled = false;
              const done = () => { if (!settled) { settled = true; res(); } };
              themeLink.addEventListener('load', done, { once: true });
              themeLink.addEventListener('error', done, { once: true });
              setTimeout(done, 600);
            });
          }
          stage.innerHTML = `<div class="id-card" id="zf"></div><div class="id-card card-back" id="zb"></div>`;
          window.mountCard(stage.querySelector('#zf'), stage.querySelector('#zb'), stateToCardData(st));
          await new Promise((res) => setTimeout(res, 70));
          const cf = await exportElementCanvas(stage.querySelector('#zf'), { src: st.avatar, zoom: st.avatarZoom, posX: st.avatarPosX, posY: st.avatarPosY }, 3);
          const cb = await exportElementCanvas(stage.querySelector('#zb'), null, 3);
          const baseSlug = slugify(st.fullName || r.id || 'card');
          let slug = baseSlug;
          let n = 2;
          while (usedSlugs.has(slug)) { slug = `${baseSlug}-${n++}`; }
          usedSlugs.add(slug);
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
          const allowedThemes = ['gdg-on-campus', 'google', 'classic', 'minimal', 'terminal'];
          const rawCd = (raw.card_data && typeof raw.card_data === 'object') ? raw.card_data : {};
          const safeCd = {};
          const ALLOWED_CD_NUM = ['nameScale', 'roleScale', 'deptScale', 'orgLogoScale', 'orgLogoX', 'orgLogoY', 'qrScale', 'badgeScale'];
          const ALLOWED_CD_BOOL = ['showQr', 'showDomains', 'showAvatar', 'hideRole', 'hideDept', 'showBarcode', 'showOrgLogo'];
          ALLOWED_CD_NUM.forEach((k) => { if (rawCd[k] !== undefined && Number.isFinite(Number(rawCd[k]))) safeCd[k] = Number(rawCd[k]); });
          ALLOWED_CD_BOOL.forEach((k) => { if (typeof rawCd[k] === 'boolean') safeCd[k] = rawCd[k]; });
          if (typeof rawCd.cardId === 'string') safeCd.cardId = rawCd.cardId.slice(0, 60);
          if (typeof rawCd.memberId === 'string') safeCd.memberId = rawCd.memberId.slice(0, 60);
          if (typeof rawCd.orgLogo === 'string' && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(rawCd.orgLogo)) safeCd.orgLogo = rawCd.orgLogo;
          if (Array.isArray(rawCd.customColors)) safeCd.customColors = rawCd.customColors.map((c) => /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : '#4285f4').slice(0, 4);
          if (Array.isArray(rawCd.elementOffsets)) safeCd.elementOffsets = rawCd.elementOffsets.slice(0, 20);
          else if (rawCd.elementOffsets && typeof rawCd.elementOffsets === 'object') safeCd.elementOffsets = rawCd.elementOffsets;
          const rawProfileUrl = String(raw.profile_url || raw.profileUrl || 'https://gdgsru.pages.dev').trim().slice(0, 300);
          let safeProfileUrl = 'https://gdgsru.pages.dev';
          try {
            const pu = new URL(rawProfileUrl);
            if (pu.protocol === 'https:' || pu.protocol === 'http:') safeProfileUrl = pu.href;
          } catch (_) {}
          const clean = {
            full_name: String(raw.full_name || raw.fullName || '').slice(0, 120),
            front_role: String(raw.front_role || raw.frontRole || '').slice(0, 120),
            department: String(raw.department || '').slice(0, 120),
            back_title: String(raw.back_title || raw.backTitle || 'Core Team').slice(0, 120),
            node: String(raw.node || 'SR University').slice(0, 120),
            term: String(raw.term || '2026').slice(0, 40),
            access_badge: String(raw.access_badge || raw.accessBadge || 'MEMBER').slice(0, 40),
            org_name: 'Google Developer Group',
            org_subline: 'On Campus • SR University',
            mission_line: 'CONNECT • LEARN • GROW',
            return_address: String(raw.return_address || raw.returnAddress || 'gdg@sru.edu.in · gdgsru.pages.dev').slice(0, 200),
            theme: allowedThemes.includes(raw.theme) ? raw.theme : 'gdg-on-campus',
            domains: Array.isArray(raw.domains) ? raw.domains.map((d) => String(d)).slice(0, 4) : ['web', 'android', 'cloud', 'aiml'],
            github: String(raw.github || '').slice(0, 200),
            linkedin: String(raw.linkedin || '').slice(0, 200),
            discord: String(raw.discord || '').slice(0, 120),
            email: String(raw.email || '').slice(0, 200),
            profile_url: safeProfileUrl,
            avatar_zoom: Math.max(50, Math.min(300, Number(raw.avatar_zoom || raw.avatarZoom || 100) || 100)),
            avatar_pos_x: Math.max(0, Math.min(100, Number(raw.avatar_pos_x ?? raw.avatarPosX ?? 50))),
            avatar_pos_y: Math.max(0, Math.min(100, Number(raw.avatar_pos_y ?? raw.avatarPosY ?? 32))),
            card_data: safeCd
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
      const paths = [...new Set(cards.map((c) => c.avatar_path).filter(Boolean))];
      const ids = cards.map((c) => c.id);
      const { error } = await sb.from('id_cards').delete().in('id', ids);
      if (error) return showToast('Clear failed — ' + error.message, true);
      if (paths.length) await sb.storage.from(idp.bucket).remove(paths).catch(() => {});
      await idp.logAction('clear', `${ids.length} cards`);
      showToast('All cards cleared');
      await loadAll();
    });

    $('#discardDraftBtn').addEventListener('click', () => {
      clearDraft();
      $('#draftBanner').style.display = 'none';
      state = freshWithOrg();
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
    applyAppName();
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
