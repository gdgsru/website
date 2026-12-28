(function () {
  const { $, esc } = GDG;
  const out = $('#nameOut');
  function names() {
    const n = GDG.naming.names($('#campus').value);
    const rows = [['Full name', n.full], ['Short name', n.short], ['Organizer title', n.organizerFull], ['Short title', n.organizerShort], ['Hashtag', n.hashtag],
      ['Bio line', `${n.organizerShort} at ${n.campus}. ${n.hashtag}`], ['Post sign-off', `${n.short} ${n.hashtag}`]];
    out.innerHTML = rows.map(([k, v], i) => `<div class="outrow"><div><small>${k}</small><span>${esc(v)}</span></div><button class="btn btn-sm" data-i="${i}" type="button">Copy</button></div>`).join('');
    out.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) GDG.copy(rows[+b.dataset.i][1]); };
  }
  $('#campus').addEventListener('input', names); names();

  const draft = $('#draft'), res = $('#result');
  let current = { issues: [] };
  function run() {
    const text = draft.value;
    $('#copyFixed').disabled = !text.trim();
    if (!text.trim()) { res.innerHTML = '<p class="muted">Paste some text to check it.</p>'; $('#fix').disabled = true; return; }
    current = GDG.naming.check(text, { social: $('#social').checked });
    let html = '', pos = 0;
    current.issues.forEach((i) => { html += esc(text.slice(pos, i.start)) + `<mark class="bad">${esc(i.match)}</mark>`; pos = i.end; });
    html += esc(text.slice(pos));
    const problems = current.issues.length + (current.missingHashtag ? 1 : 0);
    res.innerHTML = `<div class="shown-text">${html}</div>` + (problems
      ? current.issues.map((i) => `<div class="issue"><b>${esc(i.match)}</b> ${esc(i.message)}</div>`).join('') + (current.missingHashtag ? '<div class="issue">Add <b>#GDGOnCampus</b> to this post.</div>' : '')
      : '<div class="okbox">No naming problems found.</div>');
    $('#fix').disabled = current.issues.length === 0;
  }
  draft.addEventListener('input', run); $('#social').addEventListener('change', run);
  $('#fix').addEventListener('click', () => { draft.value = GDG.naming.applyFixes(draft.value, current.issues); run(); GDG.toast('Fixes applied'); });
  $('#copyFixed').addEventListener('click', () => GDG.copy(draft.value, 'Text copied'));
})();
