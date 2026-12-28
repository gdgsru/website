(function () {
  const { $, esc, icons, fmtBytes } = GDG;
  const FILTERS = [['variant', 'Style'], ['role', 'Role'], ['color', 'Color'], ['size', 'Size'], ['scale', 'Scale'], ['ext', 'Format']];
  const state = { category: 'all', variant: '', role: '', color: '', size: '', scale: '', ext: '', q: '' };
  let data = null, shown = [];
  const params = new URLSearchParams(location.search);
  if (params.get('category')) state.category = params.get('category');
  if (params.get('q')) state.q = params.get('q');
  FILTERS.forEach(([k]) => { if (params.get(k)) state[k] = params.get(k); });
  const searchEl = $('#libSearch');
  if (searchEl && state.q) searchEl.value = state.q;

  const pretty = (k, v) => k === 'ext' ? v.toUpperCase() : k === 'size' ? v.replace('x', ' x ') : v[0].toUpperCase() + v.slice(1);
  function inCat() { return data.items.filter((i) => state.category === 'all' || i.category === state.category); }
  function apply() {
    const q = (state.q || '').trim().toLowerCase();
    return inCat().filter((i) => {
      if (!FILTERS.every(([k]) => !state[k] || String(i[k] || '').toLowerCase() === state[k].toLowerCase())) return false;
      if (!q) return true;
      const hay = [i.label, i.fileName, i.category, i.path, ...(Array.isArray(i.tags) ? i.tags : [])].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  function query() {
    const p = new URLSearchParams();
    if (state.category !== 'all') p.set('category', state.category);
    if (state.q) p.set('q', state.q);
    FILTERS.forEach(([k]) => { if (state[k]) p.set(k, state[k]); });
    return p.toString();
  }

  function renderFilters() {
    const cats = [{ id: 'all', title: 'All files', count: data.items.length }, ...data.categories];
    let html = `<div class="fgroup"><h3>Category</h3><div class="chips">${cats.map((c) => `<button class="chip" type="button" data-k="category" data-v="${c.id}" aria-pressed="${state.category === c.id}">${esc(c.title)} <span class="tag">${c.count}</span></button>`).join('')}</div></div>`;
    const pool = inCat();
    FILTERS.forEach(([k, label]) => {
      const vals = [...new Set(pool.map((i) => i[k]).filter(Boolean))];
      if (vals.length < 2 && !state[k]) return;
      html += `<div class="fgroup"><h3>${label}</h3><div class="chips">${vals.sort().map((v) => `<button class="chip" type="button" data-k="${k}" data-v="${esc(v)}" aria-pressed="${state[k].toLowerCase() === String(v).toLowerCase()}">${k === 'color' && GDG.COLOR_HEX[v] ? `<span class="dot" style="background:${GDG.COLOR_HEX[v]}"></span>` : ''}${esc(pretty(k, v))}</button>`).join('')}</div></div>`;
    });
    $('#filterBox').innerHTML = html;
  }

  function renderGrid() {
    shown = apply();
    const cat = data.categories.find((c) => c.id === state.category);
    $('#count').innerHTML = `<strong>${shown.length}</strong> ${shown.length === 1 ? 'file' : 'files'}${cat ? ` in ${esc(cat.title)}` : ''}${cat ? `<span class="muted"> · ${esc(cat.blurb)}</span>` : ''}`;
    $('#empty').hidden = shown.length > 0;
    $('#grid').hidden = shown.length === 0;
    const zip = $('#zipBtn');
    zip.hidden = shown.length === 0;
    zip.href = '#download';
    zip.lastChild.textContent = ` Download ${shown.length === 1 ? 'file' : 'zip of ' + shown.length}`;
    $('#grid').innerHTML = shown.map((it, n) => `<div class="aw"><button class="acard" type="button" data-n="${n}" aria-label="Preview ${esc(it.label)}" style="width:100%;height:100%">
      <div class="im">${it.kind === 'image' ? `<img src="${esc(it.file)}" alt="" loading="lazy" decoding="async">` : icons.doc}</div>
      <div class="info"><b>${esc(it.label)}</b><span>${esc(it.ext.toUpperCase())}${it.w ? ` · ${it.w}×${it.h}` : ''} · ${fmtBytes(it.bytes)}</span></div></button>
      ${it.kind === 'image' ? `<a class="edit-chip" href="/brand-portal/editor.html?asset=${encodeURIComponent(it.id)}" aria-label="Edit ${esc(it.label)}">${icons.edit} Edit</a>` : `<a class="edit-chip" href="/brand-portal/signature.html">${icons.edit} Make signature</a>`}</div>`).join('');
  }

  function renderAll() {
    renderFilters(); renderGrid();
    history.replaceState(null, '', location.pathname + (query() ? '?' + query() : ''));
  }

  $('#filterBox').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const { k, v } = b.dataset;
    if (k === 'category') { FILTERS.forEach(([f]) => (state[f] = '')); state.category = v; }
    else state[k] = state[k].toLowerCase() === v.toLowerCase() ? '' : v;
    renderAll();
  });
  $('#clearF').addEventListener('click', () => { FILTERS.forEach(([f]) => (state[f] = '')); state.category = 'all'; state.q = ''; if (searchEl) searchEl.value = ''; renderAll(); });
  if (searchEl) searchEl.addEventListener('input', () => { state.q = searchEl.value; renderGrid(); history.replaceState(null, '', location.pathname + (query() ? '?' + query() : '')); });
  $('#zipBtn').addEventListener('click', async (e) => {
    e.preventDefault();
    if (!shown.length) return;
    const btn = $('#zipBtn');
    const prev = btn.lastChild.textContent;
    btn.lastChild.textContent = ' Preparing zip…';
    btn.style.pointerEvents = 'none';
    try {
      const cat = state.category === 'all' ? 'brand-assets' : state.category;
      await window.GDGBrandPortal.downloadZip(shown, `gdg-sru-${cat}.zip`);
      window.GDGBrandPortal.logAction?.('download_zip', `${cat} (${shown.length} files)`);
    } catch (err) {
      GDG.toast('Could not prepare download.');
    } finally {
      btn.lastChild.textContent = prev;
      btn.style.pointerEvents = '';
    }
  });
  $('#grid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    GDG.lightbox.open({ index: +b.dataset.n, items: shown.map((it) => ({
      src: it.file, title: it.label, kind: it.kind, copy: '', edit: it.kind === 'image' ? '/brand-portal/editor.html?asset=' + encodeURIComponent(it.id) : null, link: it.kind === 'image' ? null : { href: '/brand-portal/signature.html', label: 'Open the signature tool' },
      download: { href: it.file, name: it.fileName },
      meta: [['File', it.fileName], ['Format', it.ext.toUpperCase()], ...(it.w ? [['Size', `${it.w} × ${it.h} px`]] : []), ['Weight', fmtBytes(it.bytes)]],
    })) });
  });

  GDG.assets().then((d) => {
    data = d;
    if (state.category !== 'all' && !d.categories.some((c) => c.id === state.category)) state.category = 'all';
    renderAll();
  }).catch(() => {
    $('#errBox').hidden = false;
    $('#errBox').innerHTML = '<h3>The library could not load</h3><p class="muted" style="margin-top:6px">Check your Brand Portal access and internet connection, then reload the page.</p>';
  });
})();
