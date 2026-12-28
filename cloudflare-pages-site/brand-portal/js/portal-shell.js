// ============================================================
// GDG portal shell: header, footer, account state, toast, clipboard,
// data loaders and the shared lightbox. Every public page includes this.
// No dependency on api.js (that file redirects to login on a 401, which a
// public page must never do).
// ============================================================
(function () {
  'use strict';
  const GDG = (window.GDG = {});

  window.escapeHTML = window.escapeHTML || function (s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  };
  const esc = window.escapeHTML;
  GDG.esc = esc;
  GDG.$ = (sel, root) => (root || document).querySelector(sel);
  GDG.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  // ---------- icons (24px, 2px outline, same language as the brand illustrations) ----------
  const svg = (inner) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  GDG.icons = {
    brand: svg('<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.2"/><circle cx="12" cy="7.5" r="1.2"/><circle cx="15.5" cy="10" r="1.2"/><path d="M12 21c-2 0-2.5-1.6-1.6-2.8.8-1 .3-2.2-1-2.2H8"/>'),
    library: svg('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><path d="M13 17l3-3 5 5"/><circle cx="18" cy="16.5" r=".8"/>'),
    badges: svg('<circle cx="12" cy="10" r="7"/><path d="M8.5 16.5L7 22l5-2.5L17 22l-1.5-5.5"/><path d="M9 10l2 2 4-4"/>'),
    templates: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 9h18M9 9v12"/>'),
    signature: svg('<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 8l9 6 9-6"/>'),
    naming: svg('<path d="M9 3L7 21M17 3l-2 18M4 9h17M3 15h17"/>'),
    studio: svg('<rect x="5" y="2.5" width="14" height="19" rx="3"/><circle cx="12" cy="9" r="2.5"/><path d="M8.5 15.5c.8-1.6 2-2.3 3.5-2.3s2.7.7 3.5 2.3"/><path d="M9 19h6"/>'),
    copy: svg('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
    download: svg('<path d="M12 3v12M7 11l5 5 5-5"/><path d="M4 20h16"/>'),
    link: svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>'),
    arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    left: svg('<path d="M15 5l-7 7 7 7"/>'),
    right: svg('<path d="M9 5l7 7-7 7"/>'),
    external: svg('<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    doc: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),
    menu: svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    edit: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
    poster: svg('<rect x="3" y="3" width="9" height="11" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="9" height="5" rx="2"/>'),
    certificate: svg('<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M7 9h10M7 12.5h6"/><path d="M15 17l-1 4 3-1.5L20 21l-1-4"/>'),
    letter: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 12h7M9 15.5h7M9 19h4"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  };

  // ---------- modules: the single source of truth for nav, home and search ----------
  GDG.modules = window.GDG_MODULES;   // defined in /js/modules.js (loaded before this file)

  GDG.COLOR_HEX = { Blue: '#4285f4', Green: '#34a853', Red: '#ea4335', Yellow: '#f9ab00', Light: '#ffffff', Dark: '#1e1e1e' };

  // ---------- data ----------
  const cache = {};
  GDG.json = function (url) {
    if (!cache[url]) {
      cache[url] = fetch(url, { credentials: 'same-origin' }).then((r) => {
        if (!r.ok) throw new Error(`${url} returned ${r.status}`);
        return r.json();
      }).catch((e) => { delete cache[url]; throw e; });
    }
    return cache[url];
  };
  GDG.assets = () => (window.GDGBrandPortal ? window.GDGBrandPortal.getAssets() : Promise.reject(new Error('Portal auth missing')));
  GDG.templates = () => (window.GDGBrandPortal ? window.GDGBrandPortal.getTemplates() : Promise.reject(new Error('Portal auth missing')));
  GDG.fmtBytes = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
  GDG.cookie = (name) => { const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : ''; };

  // ---------- toast + clipboard ----------
  let toastEl, toastTimer;
  GDG.toast = function (msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    requestAnimationFrame(() => toastEl.classList.add('show'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  };
  GDG.copy = async function (text, msg) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:-999px;opacity:0';
      document.body.appendChild(ta); ta.select();
      let ok = false;
      try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
      ta.remove();
      if (!ok) { GDG.toast('Copy failed. Select the text and copy it manually.'); return false; }
    }
    GDG.toast(msg || 'Copied to clipboard');
    return true;
  };
  GDG.abs = (path) => new URL(path, location.origin).href;


  // ---------- grouped navigation: Brand / Assets / Create dropdowns + ID cards ----------
  const NAV_GROUPS = ['Brand', 'Assets', 'Create'];
  const caret = '<svg class="caret" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  function navMarkup(page) {
    const item = (m) => `<a href="${m.href}"${m.id === page ? ' aria-current="page"' : ''}><span class="ico t-${m.tint}">${GDG.icons[m.icon] || ''}</span><span><b>${esc(m.title)}</b><small>${esc(m.blurb)}</small></span></a>`;
    const groups = NAV_GROUPS.map((g) => {
      const items = GDG.modules.filter((m) => m.group === g);
      return `<div class="nav-group${items.some((m) => m.id === page) ? ' cur' : ''}"><button type="button" class="nav-btn" id="ng-${g}" aria-haspopup="true" aria-expanded="false">${g}${caret}</button>
        <div class="nav-menu" role="group" aria-labelledby="ng-${g}"><div class="nav-menu-in">${items.map(item).join('')}</div></div></div>`;
    }).join('');
    const tops = GDG.modules.filter((m) => !m.group).map((m) => `<a class="nav-top"${m.id === page ? ' aria-current="page"' : ''} href="${m.href}">${esc(m.nav)}</a>`).join('');
    return groups + tops;
  }
  function wireNav(header) {
    const groups = GDG.$$('.nav-group', header);
    const setOpen = (g, on) => { g.classList.toggle('open', on); g.querySelector('.nav-btn').setAttribute('aria-expanded', String(on)); };
    const closeAll = (except) => groups.forEach((g) => { if (g !== except) setOpen(g, false); });
    groups.forEach((g) => {
      const btn = g.querySelector('.nav-btn'), links = () => GDG.$$('.nav-menu a', g);
      btn.addEventListener('click', () => { const on = !g.classList.contains('open'); closeAll(g); setOpen(g, on); });
      btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); closeAll(g); setOpen(g, true); links()[0].focus(); } });
      g.querySelector('.nav-menu').addEventListener('keydown', (e) => {
        const l = links(), i = l.indexOf(document.activeElement);
        if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
        else if (e.key === 'Escape') { e.stopPropagation(); setOpen(g, false); btn.focus(); }
      });
      g.addEventListener('focusout', (e) => { if (!g.contains(e.relatedTarget)) setOpen(g, false); });
    });
    document.addEventListener('click', (e) => { if (!e.target.closest('.nav-group')) closeAll(); });
  }

  // ---------- header / footer ----------
  function renderChrome() {
    const page = document.body.dataset.page || '';
    const header = document.getElementById('site-header');
    if (header) {
      header.outerHTML = `
      <header class="site-header">
        <div class="wrap">
          <a class="logo" href="/studio/" aria-label="GDG SRU Studio home"><img src="/brand-portal/img/gdg-mark.svg" alt=""><span>GDG SRU <small>studio</small></span></a>
          <nav class="site-nav" id="siteNav" aria-label="Main">
            ${navMarkup(page)}
            <a class="nav-mobile-only" id="navSign" href="/admin/#/studio">← Mission Control</a>
          </nav>
          <div class="account" id="account"></div>
          <button class="btn icon-btn nav-toggle" id="navToggle" aria-label="Menu" aria-expanded="false" aria-controls="siteNav">${GDG.icons.menu}</button>
        </div>
        <div class="strip" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      </header>`;
      wireNav(document.querySelector('.site-header'));
      const toggle = document.getElementById('navToggle');
      const nav = document.getElementById('siteNav');
      toggle.addEventListener('click', () => {
        const open = nav.classList.toggle('open');
        toggle.setAttribute('aria-expanded', String(open));
      });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); } });
    }
    const footer = document.getElementById('site-footer');
    if (footer) {
      footer.outerHTML = `
      <footer class="site-footer">
        <div class="wrap">
          <div>
            <p><strong>GDG on Campus portal.</strong> Built from the official GDG On Campus brand guide. Google and the Google Developer Groups marks are trademarks of Google LLC. Use them as the brand guide directs.</p>
          </div>
          <nav aria-label="Footer">${GDG.modules.map((m) => `<a href="${m.href}">${esc(m.title)}</a>`).join('')}</nav>
        </div>
      </footer>`;
    }
  }

  async function renderAccount() {
    const box = document.getElementById('account');
    if (!box) return;
    box.innerHTML = `<a class="btn btn-sm" href="/studio/">← Studio</a> <a class="btn btn-sm" href="/admin/#/studio">MC</a>`;
    try {
      const user = await (window.GDGBrandPortal ? window.GDGBrandPortal.ready : Promise.resolve(null));
      GDG.user = user || null;
      if (user) {
        box.innerHTML = `<a class="btn btn-sm" href="/studio/">← Studio</a>
          <a class="btn btn-sm" href="/admin/#/studio">MC</a>
          <span class="who" title="${esc(user.email || '')}"><strong>${esc(user.name || user.email)}</strong></span>`;
      }
    } catch (e) { /* blocked screen handles unauthorized state */ }
    document.dispatchEvent(new CustomEvent('gdg:account', { detail: GDG.user || null }));
  }

  // ---------- lightbox ----------
  // GDG.lightbox.open({ items:[{src,title,meta:[[k,v]],download:{href,name}|null,copy,kind,link:{href,label}}], index })
  GDG.lightbox = (function () {
    let root, state, opener;
    function build() {
      root = document.createElement('div');
      root.className = 'lb'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Preview');
      root.innerHTML = `<div class="lb-card">
        <div class="lb-view" id="lbView">
          <button class="btn icon-btn lb-nav lb-prev" id="lbPrev" aria-label="Previous">${GDG.icons.left}</button>
          <div id="lbStage"></div>
          <button class="btn icon-btn lb-nav lb-next" id="lbNext" aria-label="Next">${GDG.icons.right}</button>
        </div>
        <aside class="lb-side">
          <button class="btn icon-btn lb-close" id="lbClose" aria-label="Close preview">${GDG.icons.close}</button>
          <div class="lb-count" id="lbCount"></div>
          <h3 id="lbTitle"></h3>
          <dl class="lb-meta" id="lbMeta"></dl>
          <div class="lb-actions" id="lbActions"></div>
        </aside>
      </div>`;
      root.addEventListener('click', (e) => { if (e.target === root) close(); });
      root.querySelector('#lbClose').addEventListener('click', close);
      root.querySelector('#lbPrev').addEventListener('click', () => go(-1));
      root.querySelector('#lbNext').addEventListener('click', () => go(1));
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'Tab') {
        const f = GDG.$$('button, a[href]', root).filter((x) => !x.disabled && x.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function go(d) {
      if (!state || state.items.length < 2) return;
      state.index = (state.index + d + state.items.length) % state.items.length;
      paint();
    }
    function paint() {
      const it = state.items[state.index];
      const stage = root.querySelector('#lbStage');
      stage.innerHTML = it.kind === 'document'
        ? `<div class="lb-doc">${GDG.icons.doc}<p style="margin-top:10px;font-weight:600">${esc(it.title)}</p><p class="muted" style="font-size:.85rem">No preview for this file type</p></div>`
        : `<img src="${esc(it.src)}" alt="${esc(it.title)}">`;
      root.querySelector('#lbTitle').textContent = it.title;
      root.querySelector('#lbCount').textContent = state.items.length > 1 ? `${state.index + 1} of ${state.items.length}` : '';
      root.querySelector('#lbMeta').innerHTML = (it.meta || []).map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      const actions = [];
      if (it.edit) actions.push(`<a class="btn btn-primary" href="${esc(it.edit)}">${GDG.icons.edit} Edit this asset</a>`);
      if (it.download) actions.push(`<a class="btn${it.edit ? '' : ' btn-primary'}" href="${esc(it.download.href)}" download="${esc(it.download.name || '')}">${GDG.icons.download} Download</a>`);
      if (it.link) actions.push(`<a class="btn" href="${esc(it.link.href)}" target="_blank" rel="noopener noreferrer">${GDG.icons.external} ${esc(it.link.label)}</a>`);
      if (it.copy) actions.push(`<button class="btn" type="button" id="lbCopy">${GDG.icons.link} Copy link</button>`);
      root.querySelector('#lbActions').innerHTML = actions.join('');
      const c = root.querySelector('#lbCopy');
      if (c) c.addEventListener('click', () => GDG.copy(GDG.abs(it.copy), 'Link copied'));
      const many = state.items.length > 1;
      root.querySelector('#lbPrev').hidden = !many; root.querySelector('#lbNext').hidden = !many;
    }
    function open(opts) {
      if (!root) build();
      opener = document.activeElement;
      state = { items: opts.items, index: opts.index || 0 };
      document.body.appendChild(root);
      document.body.style.overflow = 'hidden';
      document.addEventListener('keydown', onKey);
      paint();
      root.querySelector('#lbClose').focus();
    }
    function close() {
      if (!root || !root.isConnected) return;
      root.remove();
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
      if (state && state.onClose) state.onClose();
      if (opener && opener.focus) opener.focus();
    }
    return { open, close };
  })();

  document.addEventListener('DOMContentLoaded', () => { renderChrome(); renderAccount(); });
})();
