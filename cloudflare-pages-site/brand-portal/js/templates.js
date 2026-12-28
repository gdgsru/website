(function () {
  const { $, $$, esc, icons } = GDG;
  GDG.templates().then((m) => {
    const secs = m.sections;
    let active = 'all';
    const tabs = [{ id: 'all', title: 'All' }, ...secs];
    $('#tabs').innerHTML = tabs.map((t) => `<a href="#" role="tab" data-t="${t.id}" aria-selected="${t.id === 'all'}">${esc(t.title)}</a>`).join('');
    function paint() {
      $$('#tabs a').forEach((a) => a.setAttribute('aria-selected', String(a.dataset.t === active)));
      $('#tplList').innerHTML = secs.filter((s) => active === 'all' || s.id === active).map((s) => `
        <div class="section-head" style="margin-top:8px"><h2>${esc(s.title)}</h2></div>
        ${s.groups.map((g) => {
          const tall = g.items.every((i) => i.h > i.w * 1.2);
          return `<div class="tpl-group" id="${g.id}"><div class="tpl-head"><div><h3>${esc(g.title)}</h3><p>${esc(g.note)}</p></div>
            ${g.source ? `<a class="btn btn-sm" href="${esc(g.source)}" target="_blank" rel="noopener noreferrer">${icons.external} Editable files</a>` : ''}</div>
            <div class="tpl-grid${tall ? ' tall' : ''}">${g.items.map((it, n) => `<div class="tw"><button class="tcard" type="button" data-g="${g.id}" data-n="${n}" aria-label="Preview ${esc(it.label)}"><img src="${esc(it.url)}" width="${Math.round(Math.min(it.w, 1000) * (it.w > 1000 || it.h > 1000 ? 1000 / Math.max(it.w, it.h) : 1))}" height="${Math.round(it.h * (it.w > 1000 || it.h > 1000 ? 1000 / Math.max(it.w, it.h) : 1))}" alt="${esc(it.label)}" loading="lazy"></button><a class="edit-chip" href="/brand-portal/editor.html?tpl=${encodeURIComponent(it.edit)}" aria-label="Edit ${esc(it.label)}">${icons.edit} Edit</a></div>`).join('')}</div></div>`;
        }).join('')}`).join('');
    }
    $('#tabs').addEventListener('click', (e) => { const a = e.target.closest('[data-t]'); if (!a) return; e.preventDefault(); active = a.dataset.t; paint(); });
    $('#tplList').addEventListener('click', (e) => {
      const b = e.target.closest('.tcard'); if (!b) return;
      const g = secs.flatMap((s) => s.groups).find((x) => x.id === b.dataset.g);
      GDG.lightbox.open({ index: +b.dataset.n, items: g.items.map((it) => ({
        src: it.url, title: it.label, kind: 'image', edit: '/brand-portal/editor.html?tpl=' + encodeURIComponent(it.edit),
        download: { href: it.url, name: it.file.split('/').pop() },
        link: g.source ? { href: g.source, label: 'Open editable files' } : null,
        meta: [['Set', g.title], ['Original', `${it.w} × ${it.h} px`], ['Editor', 'Opens the full-size version']],
      })) });
    });
    paint();
    if (location.hash.length > 1) {
      const el = document.getElementById(location.hash.slice(1));
      if (el) el.scrollIntoView();
    }
  }).catch(() => { $('#tplList').innerHTML = '<div class="panel pad tint-red"><h3>Templates could not load</h3><p class="muted">Check your Brand Portal access and internet connection, then reload.</p></div>'; });
})();
