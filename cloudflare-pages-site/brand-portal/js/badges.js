(function () {
  const { $, esc, icons, fmtBytes } = GDG;
  const COPY = {
    member: ['Member', 'For people who attend and take part in your chapter.', 'blue'],
    speaker: ['Speaker', 'For people who have given a talk or run a session.', 'yellow'],
    organizer: ['Organizer', 'For the team that runs the chapter.', 'green'],
  };
  GDG.assets().then(({ items }) => {
    const all = items.filter((i) => i.category === 'badges');
    $('#badgeList').innerHTML = Object.keys(COPY).map((role) => {
      const files = all.filter((i) => i.role === role);
      if (!files.length) return '';
      const hero = files.find((i) => i.ext === 'png' && i.variant === 'badge' && i.scale === '2x') || files.find((i) => i.kind === 'image');
      const [name, desc, tint] = COPY[role];
      return `<article class="panel role-panel tint-${tint}" id="${role}">
        <div class="hero-badge"><img src="${esc(hero.file)}" alt="${name} badge"></div>
        <div><h2>${name}</h2><p class="desc">${desc}</p>
          <div class="files">${files.map((f) => `<div class="frow"><img src="${esc(f.file)}" alt="" loading="lazy"><div><b>${esc(f.label)}</b><small>${esc(f.ext.toUpperCase())}${f.w ? ` · ${f.w}×${f.h}` : ''} · ${fmtBytes(f.bytes)}</small></div>
            <button class="btn btn-sm btn-view" type="button" data-id="${esc(f.id)}">Preview</button>
            <span class="row">${f.kind === 'image' ? `<a class="btn btn-sm" href="/brand-portal/editor.html?asset=${encodeURIComponent(f.id)}">${icons.edit} Edit</a>` : ''}<a class="btn btn-sm btn-primary" href="${esc(f.file)}" download="${esc(f.fileName)}">${icons.download} Download</a></span></div>`).join('')}</div>
          <p style="margin-top:14px"><button class="btn btn-sm" type="button" data-zip-role="${role}">${icons.download} All ${name.toLowerCase()} files (zip)</button></p></div></article>`;
    }).join('');
    $('#badgeList').addEventListener('click', async (e) => {
      const zb = e.target.closest('[data-zip-role]');
      if (zb) {
        const role = zb.dataset.zipRole;
        const files = all.filter((i) => i.role === role);
        const orig = zb.textContent;
        zb.disabled = true; zb.textContent = 'Preparing zip…';
        try { await window.GDGBrandPortal.downloadZip(files, `gdg-sru-badges-${role}.zip`); }
        catch (_) { GDG.toast('Could not prepare download.'); }
        finally { zb.disabled = false; zb.textContent = orig; }
        return;
      }
      const b = e.target.closest('[data-id]'); if (!b) return;
      const f = all.find((i) => i.id === b.dataset.id); const group = all.filter((i) => i.role === f.role && i.kind === 'image');
      GDG.lightbox.open({ index: group.indexOf(f), items: group.map((it) => ({ src: it.file, title: it.label, kind: it.kind, copy: '', edit: '/brand-portal/editor.html?asset=' + encodeURIComponent(it.id), download: { href: it.file, name: it.fileName }, meta: [['File', it.fileName], ...(it.w ? [['Size', `${it.w} × ${it.h} px`]] : [])] })) });
    });
    if (location.hash) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
  }).catch(() => { $('#badgeList').innerHTML = '<div class="panel pad tint-red"><h3>The badges could not load</h3><p class="muted">Check your Brand Portal access and internet connection, then reload.</p></div>'; });
})();
