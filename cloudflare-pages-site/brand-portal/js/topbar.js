// Same Brand / Assets / Create menu as the light header, for the dark studio pages. Data comes from /js/modules.js.
(function () {
  'use strict';
  const bar = document.querySelector('nav.topbar'), M = window.GDG_MODULES || [];
  if (!bar || !M.length) return;
  const page = document.body.dataset.page || '';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const caret = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const link = (m) => `<a href="${m.href}"${m.id === page ? ' aria-current="page"' : ''}>${esc(m.title)}</a>`;
  const groups = ['Brand', 'Assets', 'Create'].map((g) => {
    const items = M.filter((m) => m.group === g);
    return `<div class="tb-g${items.some((m) => m.id === page) ? ' cur' : ''}"><button type="button" class="tb-btn" aria-haspopup="true" aria-expanded="false">${g}${caret}</button><div class="tb-menu"><div class="tb-menu-in">${items.map(link).join('')}</div></div></div>`;
  }).join('');
  const tops = M.filter((m) => !m.group).map((m) => `<a class="tb-top"${m.id === page ? ' aria-current="page"' : ''} href="${m.href}">${esc(m.nav)}</a>`).join('');
  bar.innerHTML = `<a class="tb-brand" href="/studio/"><img src="/brand-portal/img/gdg-mark.svg" alt=""><span>GDG SRU Studio</span></a>
    <button type="button" class="tb-burger" aria-expanded="false" aria-label="Menu">Menu</button>
    <div class="tb-links">${groups}<a class="tb-top" href="/id-portal/">ID Cards</a><a class="tb-top" href="/admin/#/studio">← MC</a></div>`;
  const gs = [...bar.querySelectorAll('.tb-g')], burger = bar.querySelector('.tb-burger');
  const setOpen = (g, on) => { g.classList.toggle('open', on); g.querySelector('.tb-btn').setAttribute('aria-expanded', String(on)); };
  const closeAll = (but) => gs.forEach((g) => { if (g !== but) setOpen(g, false); });
  gs.forEach((g) => {
    const btn = g.querySelector('.tb-btn'), links = () => [...g.querySelectorAll('.tb-menu a')];
    btn.addEventListener('click', () => { const on = !g.classList.contains('open'); closeAll(g); setOpen(g, on); });
    btn.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown') { e.preventDefault(); closeAll(g); setOpen(g, true); links()[0].focus(); } });
    g.querySelector('.tb-menu').addEventListener('keydown', (e) => {
      const l = links(), i = l.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); l[(i + 1) % l.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); l[(i - 1 + l.length) % l.length].focus(); }
      else if (e.key === 'Escape') { setOpen(g, false); btn.focus(); }
    });
    g.addEventListener('focusout', (e) => { if (!g.contains(e.relatedTarget)) setOpen(g, false); });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.tb-g')) closeAll(); if (!e.target.closest('nav.topbar')) { bar.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } });
  burger.addEventListener('click', () => { const on = bar.classList.toggle('open'); burger.setAttribute('aria-expanded', String(on)); });
})();
