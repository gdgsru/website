(function () {
  const { $, $$, esc } = GDG;
  $('#fontsLink').href = GDG.links.fonts;
  $('#doList').innerHTML = [
    'Use “Google Developer Group on Campus [Campus Name]” or “GDG on Campus [Campus Name]”.',
    'Use “Google Developer Groups on Campus Organizer” or “GDG on Campus Organizer” as your title.',
    'Use #GDGOnCampus on social posts.',
    'Spell out the full name on first mention, such as on resumes and press.'].map((t) => `<li>${esc(t)}</li>`).join('');
  $('#dontList').innerHTML = [
    'Do not use “GDG” alone. It gets confused with other GDG groups.',
    'Do not use #GDG as your hashtag.',
    'Do not drop “on Campus” from the group name.'].map((t) => `<li>${esc(t)}</li>`).join('');

  const campus = $('#campus'), out = $('#nameOut');
  function names() {
    const n = GDG.naming.names(campus.value);
    const rows = [['Full name', n.full], ['Short name', n.short], ['Organizer title', n.organizerFull], ['Short title', n.organizerShort], ['Hashtag', n.hashtag]];
    out.innerHTML = rows.map(([k, v], i) => `<div class="outrow"><div><small>${k}</small><span>${esc(v)}</span></div><button class="btn btn-sm" data-i="${i}" type="button">Copy</button></div>`).join('');
    out.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) GDG.copy(rows[+b.dataset.i][1]); };
  }
  campus.addEventListener('input', names); names();

  // colors
  let fmt = 'hex';
  function paint() {
    $('#palette').innerHTML = GDG.palette.map((g) => `<div class="palette-group"><h3>${esc(g.title)}</h3><p>${esc(g.note)}</p><div class="swatch-grid">${g.colors.map((c) => {
      const val = fmt === 'hex' ? [c.hex.toUpperCase(), `RGB ${GDG.rgbString(c.hex)}`] : [c.cmyk, c.pantone || 'No Pantone listed'];
      return `<button class="swatch" type="button" data-copy="${esc(fmt === 'hex' ? c.hex.toUpperCase() : c.cmyk)}" data-name="${esc(c.name)}" aria-label="Copy ${esc(c.name)} ${esc(val[0])}"><div class="chipfill" style="background:${c.hex}"></div><div class="meta"><b>${esc(c.name)}</b><span>${esc(val[0])}</span><span>${esc(val[1])}</span></div></button>`;
    }).join('')}</div></div>`).join('');
  }
  $('#palette').addEventListener('click', (e) => { const b = e.target.closest('[data-copy]'); if (b) GDG.copy(b.dataset.copy, `${b.dataset.name}: ${b.dataset.copy} copied`); });
  $$('[data-fmt]').forEach((b) => b.addEventListener('click', () => { fmt = b.dataset.fmt; $$('[data-fmt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); paint(); }));
  paint();
  $('#copyCss').addEventListener('click', () => GDG.copy(GDG.cssVars(), 'CSS variables copied'));
  $('#copyTw')?.addEventListener('click', () => {
    const obj = {};
    GDG.allColors().forEach((c) => {
      const k = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-$/, '');
      obj[k] = c.hex.toUpperCase();
    });
    const tw = `// tailwind.config.js -> theme.extend.colors.gdg\n${JSON.stringify({ gdg: obj }, null, 2)}`;
    GDG.copy(tw, 'Tailwind color tokens copied');
  });
  $('#dlJson')?.addEventListener('click', () => {
    const payload = {
      chapter: 'GDG on Campus SR University',
      hashtag: '#GDGOnCampus',
      fonts: { primary: 'Google Sans', mono: 'Roboto Mono' },
      palette: GDG.palette
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = 'gdg-sru-brand-tokens.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('#dlCss').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([GDG.cssVars()], { type: 'text/css' }));
    const a = document.createElement('a'); a.href = url; a.download = 'gdg-sru-colors.css'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  // contrast: for every color, best of black/white text
  $('#contrast').innerHTML = GDG.allColors().map((c) => {
    const w = GDG.contrast(c.hex, '#ffffff'), k = GDG.contrast(c.hex, '#1e1e1e');
    const useDark = k >= w, best = Math.max(w, k);
    return `<div class="cc" style="background:${c.hex};color:${useDark ? '#1e1e1e' : '#fff'}"><b>${esc(c.name)}</b>${useDark ? 'Black 02' : 'White'} text<small>${best.toFixed(1)}:1 ${best >= 4.5 ? 'passes AA' : 'large text only'}</small></div>`;
  }).join('');
  if (location.hash === '#colors') $('#colors').scrollIntoView();
})();
