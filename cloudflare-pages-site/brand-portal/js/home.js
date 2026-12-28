// Home page: section list + live preview stage, search, copy buttons, palette.
(function () {
  'use strict';
  const { $, $$, esc, icons, modules } = GDG;
  const BRAND = '/assets/brand/';

  // ---------- static bits ----------
  $('#searchIcon').innerHTML = icons.search;
  $$('[data-copy]').forEach((b) => b.addEventListener('click', () => GDG.copy(b.dataset.copy)));
  $('#homePalette').innerHTML = GDG.palette[0].colors.map((c) => `
    <button class="swatch" type="button" data-hex="${c.hex}" aria-label="Copy ${esc(c.name)} ${c.hex}">
      <div class="chipfill" style="background:${c.hex}"></div>
      <div class="meta"><b>${esc(c.name)}</b><span>${c.hex.toUpperCase()}</span></div>
    </button>`).join('');
  $('#homePalette').addEventListener('click', (e) => { const b = e.target.closest('[data-hex]'); if (b) GDG.copy(b.dataset.hex.toUpperCase(), `${b.dataset.hex.toUpperCase()} copied`); });

  // ---------- section list ----------
  const list = $('#modlist');
  list.innerHTML = modules.map((m) => `
    <div class="modrow">
      <button class="modrow-main" type="button" data-id="${m.id}" aria-pressed="false">
        <span class="ico t-${m.tint}">${icons[m.icon]}</span>
        <span><b>${esc(m.title)}</b><span class="b">${esc(m.blurb)}</span></span>
      </button>
      <a class="modrow-open" href="${m.href}" aria-label="Open ${esc(m.title)}">${icons.arrow}</a>
    </div>`).join('');

  // ---------- previews ----------
  const tile = (src, cap, href) => `<a class="pv-tile" href="${esc(href)}"><div class="im"><img src="${esc(src)}" alt="" loading="lazy"></div><div class="cap">${esc(cap)}</div></a>`;
  const pick = (items, fn) => items.find(fn);

  const previews = {
    brand() {
      const core = GDG.palette[0].colors;
      return `<div class="pv-swatches">${core.map((c) => `<button class="pv-sw" type="button" data-hex="${c.hex}" aria-label="Copy ${esc(c.name)}"><i style="background:${c.hex}"></i><span>${c.hex.toUpperCase()}</span></button>`).join('')}</div>
        <div class="pv-type"><div class="aa">Aa</div><div><div class="w"><span style="font-weight:400">Regular</span><span style="font-weight:500">Medium</span><span style="font-weight:600">SemiBold</span><span style="font-weight:700">Bold</span></div><p class="muted" style="font-size:.88rem;margin-top:4px">Google Sans for headlines and body copy.</p></div></div>
        <div class="pv-quote"><strong>Naming:</strong> Google Developer Group on Campus [Campus Name]</div>`;
    },
    async library() {
      const { items } = await GDG.assets();
      const want = [['logos', (i) => i.variant === 'horizontal' && i.color === 'Light'], ['landing-headers', (i) => i.color === 'Green' && i.size === '1440x500'], ['bevy-headers', (i) => i.color === 'Red'], ['blog-images', (i) => i.color === 'Yellow' && i.size === '1024x512'], ['email-headers', () => true], ['web-banners', (i) => i.color === 'Blue']];
      const tiles = want.map(([cat, fn]) => { const it = pick(items.filter((i) => i.category === cat), fn); return it && tile(it.file, it.label, `/brand-portal/library.html?category=${cat}`); }).filter(Boolean);
      return `<div class="pv-grid">${tiles.join('')}</div><p class="muted" style="font-size:.9rem">${items.length} files across ${new Set(items.map((i) => i.category)).size} categories. Filter by color, size and type, then download one file or a zip.</p>`;
    },
    async badges() {
      const { items } = await GDG.assets();
      const b = ['member', 'speaker', 'organizer'].map((r) => items.find((i) => i.category === 'badges' && i.role === r && i.variant === 'badge' && i.ext === 'png' && i.scale === '1x')).filter(Boolean);
      return `<div class="pv-badges">${b.map((i) => `<a class="pv-badge" href="/brand-portal/badges.html#${i.role}" style="text-decoration:none"><img src="${esc(i.file)}" alt="${esc(i.role)} badge" loading="lazy"><b>${esc(i.role[0].toUpperCase() + i.role.slice(1))}</b></a>`).join('')}</div>
        <p class="muted" style="font-size:.9rem">PNG at 1x and 2x, SVG, and social-sized versions for each role.</p>`;
    },
    async templates() {
      const m = await GDG.templates();
      const groups = m.sections.flatMap((s) => s.groups);
      const want = ['evergreen', 'speaker', 'linkedin', 'signage-poster', 'stickers', 'tshirts'];
      const tiles = want.map((id) => { const g = groups.find((x) => x.id === id); return g && tile(g.items[0].url, g.title, '/brand-portal/templates.html#' + g.id); }).filter(Boolean);
      return `<div class="pv-grid">${tiles.join('')}</div><p class="muted" style="font-size:.9rem">${groups.length} template sets, each linked to its editable files.</p>`;
    },
    async editor() {
      const { items } = await GDG.assets();
      const it = items.find((i) => i.category === 'landing-headers' && i.color === 'Green' && i.size === '1440x500') || items.find((i) => i.category === 'landing-headers');
      return `<div class="pv-ed"><div class="pv-ed-img">${it ? `<img src="${esc(it.file)}" alt="">` : ''}<div class="pv-sel" aria-hidden="true"><b>Your campus name</b><i class="tl"></i><i class="tr"></i><i class="bl"></i><i class="br"></i></div></div>
        <ul class="pv-list"><li><b>Replace text:</b> drag over the placeholder. The patch matches the background and your text uses Google Sans.</li><li><b>Add</b> text, shapes, logos, badges or your own images.</li><li><b>Pick</b> brand colors or sample any color from the design.</li><li><b>Undo, autosave</b>, then export PNG, JPG or WebP at full size.</li></ul>
        <p><a class="btn btn-sm btn-primary" href="${it ? '/brand-portal/editor.html?asset=' + encodeURIComponent(it.id) : '/brand-portal/editor.html'}">Try it on this header</a></p></div>`;
    },
    async poster() {
      const urls = await window.GDGBrandPortal.signMany(['media/poster/cover.webp', 'media/poster/solo.webp', 'media/poster/squad.webp']);
      const s = (n, cap) => `<figure class="pv-slide"><img src="${esc(urls['media/poster/' + n + '.webp'] || '')}" alt="${cap} slide" loading="lazy"><figcaption>${cap}</figcaption></figure>`;
      return `<div class="pv-slides">${s('cover', 'Cover')}${s('solo', 'Solo')}${s('squad', 'Squad')}</div>
        <ul class="pv-list"><li><b>Eight team presets</b> (executive, technical, advisory and more), each with cover, solo and squad slides.</li><li><b>Drag and zoom</b> photos, resize every element, switch themes.</li><li><b>Keep dozens of posters</b> on this device, then back them all up as one ZIP.</li><li>Export <b>PNG, JPG, ZIP or PDF</b>.</li></ul>`;
    },
    async certificate() {
      const url = await window.GDGBrandPortal.signUrl('media/doc/certificate.webp');
      return `<figure class="pv-doc"><img src="${esc(url)}" alt="Certificate of participation" loading="lazy"></figure>
        <ul class="pv-list"><li><b>Paste a list of names</b> and download a ZIP of PDFs, or one multi-page PDF. Reference numbers count up for you.</li><li>Add partner logos for co-hosted events, your own logo, watermark and signatures.</li><li>Landscape A4. Your work is saved on this device.</li></ul>`;
    },
    async letterhead() {
      const url = await window.GDGBrandPortal.signUrl('media/doc/letterhead.webp');
      return `<div class="pv-docrow"><figure class="pv-doc pv-letter"><img src="${esc(url)}" alt="Official letterhead" loading="lazy"></figure>
        <ul class="pv-list"><li><b>Pick a committee member</b> and the letter fills in their name, role and division.</li><li>Three signature slots, your logo and watermark.</li><li><b>Download a PDF</b> in one click (A4, pages break between paragraphs), or print from the browser.</li><li>Saved on this device.</li></ul></div>`;
    },
    signature() {
      const r = GDG.signature.build({ name: 'Priya Sharma', role: 'organizer', campus: 'JNTU Hyderabad', email: 'priya@example.edu', website: 'gdg.community.dev', accent: 'multi' });
      return `<div class="pv-sig">${r.html}</div><p class="muted" style="font-size:.9rem">Fill in your details, then copy a signature that pastes cleanly into Gmail or Outlook.</p>`;
    },
    naming() {
      const n = GDG.naming.names('JNTU Hyderabad');
      const row = (k, v) => `<div class="row"><small>${k}</small><span>${esc(v)}</span></div>`;
      return `<div class="pv-names">${row('Group name', n.full)}${row('Short form', n.short)}${row('Organizer title', n.organizerFull)}${row('Hashtag', n.hashtag)}</div>
        <p class="muted" style="font-size:.9rem">Type your campus name for your own versions, or paste a draft to check it against the rules.</p>`;
    },
    studio() {
      return `<p class="muted">ID Card Studio is kept separate from this portal.</p>`;
    },
  };

  // ---------- stage ----------
  const body = $('#stageBody');
  let current = null, token = 0;
  async function show(id, opts) {
    const m = modules.find((x) => x.id === id) || modules[0];
    current = m.id;
    const mine = ++token;
    $$('.modrow-main').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === m.id)));
    $('#stagePath').textContent = m.href;
    $('#stageOpen').href = m.href;
    $('#stageOpen').textContent = 'Open ' + m.title;
    body.innerHTML = `<h2>${esc(m.title)}</h2><p>${esc(m.blurb)}</p><div class="muted" style="padding:30px 0">Loading preview…</div>`;
    let out;
    try { out = await previews[m.id](); } catch (e) { out = `<p class="muted">The preview could not load. <a href="${m.href}">Open ${esc(m.title)}</a> directly.</p>`; }
    if (mine !== token) return;
    const html = typeof out === 'string' ? out : out.html;
    body.innerHTML = `<h2>${esc(m.title)}</h2><p>${esc(m.blurb)}</p>${html}`;
    body.classList.remove('swap'); void body.offsetWidth; body.classList.add('swap');
    if (out.after) out.after(body);
    if (opts && opts.scroll && window.matchMedia('(max-width: 1000px)').matches) $('.stage').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('.modrow-main'); if (b) show(b.dataset.id, { scroll: true }); });
  body.addEventListener('click', (e) => { const b = e.target.closest('[data-hex]'); if (b) GDG.copy(b.dataset.hex.toUpperCase(), `${b.dataset.hex.toUpperCase()} copied`); });
  document.addEventListener('gdg:account', () => { if (current === 'studio') show('studio'); });
  show('brand');

  // ---------- search ----------
  const q = $('#q'), box = $('#results');
  let index = null, active = -1, hits = [];
  async function buildIndex() {
    if (index) return index;
    const [a, t] = await Promise.all([GDG.assets().catch(() => ({ items: [] })), GDG.templates().catch(() => ({ sections: [] }))]);
    const out = [];
    modules.forEach((m) => out.push({ kind: 'Section', title: m.title, sub: m.blurb, href: m.href, text: `${m.title} ${m.blurb} ${m.words}`, icon: m.icon }));
    GDG.allColors().forEach((c) => out.push({ kind: 'Color', title: `${c.name} ${c.hex.toUpperCase()}`, sub: c.group, href: '/brand#colors', text: `${c.name} ${c.hex} ${c.pantone} ${c.group} color`, swatch: c.hex }));
    a.items.forEach((i) => out.push({ kind: 'Asset', title: i.label, sub: `${i.fileName} · ${i.ext.toUpperCase()}${i.w ? ` · ${i.w}×${i.h}` : ''}`, href: `/library?category=${i.category}`, text: `${i.label} ${i.fileName} ${i.category} ${i.color || ''} ${i.variant || ''} ${i.role || ''}`, img: i.kind === 'image' ? i.file : null, icon: 'doc' }));
    t.sections.forEach((s) => s.groups.forEach((g) => out.push({ kind: 'Template', title: g.title, sub: g.note, href: '/templates#' + g.id, text: `${g.title} ${g.note} ${s.title} template`, img: '/media/templates/' + g.items[0].file })));
    index = out; return out;
  }
  function render() {
    if (!hits.length) { box.innerHTML = `<div class="none">No matches for “${esc(q.value)}”. Try “logo”, “green”, “poster” or “badge”.</div>`; return; }
    box.innerHTML = hits.map((h, i) => `<a class="result" role="option" id="r${i}" aria-selected="${i === active}" href="${esc(h.href)}">
      <span class="thumb" ${h.swatch ? `style="background:${h.swatch}"` : ''}>${h.img ? `<img src="${esc(h.img)}" alt="" loading="lazy">` : h.swatch ? '' : icons[h.icon || 'doc']}</span>
      <span><b>${esc(h.title)}</b><span class="sub">${esc(h.sub)}</span></span><span class="tag">${h.kind}</span></a>`).join('');
  }
  function open() { box.hidden = false; q.setAttribute('aria-expanded', 'true'); }
  function close() { box.hidden = true; q.setAttribute('aria-expanded', 'false'); active = -1; q.removeAttribute('aria-activedescendant'); }
  q.addEventListener('input', async () => {
    const terms = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return close();
    const idx = await buildIndex();
    if (q.value.toLowerCase().split(/\s+/).filter(Boolean).join(' ') !== terms.join(' ')) return;
    hits = idx.map((x) => { const t = x.text.toLowerCase(); if (!terms.every((w) => t.includes(w))) return null; const title = x.title.toLowerCase(); return { x, s: terms.reduce((a, w) => a + (title.includes(w) ? 2 : 1), 0) + (x.kind === 'Section' ? 3 : 0) }; })
      .filter(Boolean).sort((a, b) => b.s - a.s).slice(0, 8).map((h) => h.x);
    active = hits.length ? 0 : -1; render(); open();
  });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { close(); return; }
    if (box.hidden || !hits.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length; render();
      q.setAttribute('aria-activedescendant', 'r' + active); $('#r' + active, box).scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); location.href = hits[active].href; }
  });
  document.addEventListener('click', (e) => { if (!$('#search').contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); q.focus(); } });
})();
