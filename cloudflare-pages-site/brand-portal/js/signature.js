(function () {
  const { $, $$ } = GDG;
  const KEY = 'gdg-signature-v1';
  const form = $('#sigForm');
  const read = () => Object.fromEntries(new FormData(form).entries());
  try { const saved = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.entries(saved).forEach(([k, v]) => { if (form.elements[k] && typeof v === 'string') form.elements[k].value = v; }); } catch (e) { /* no saved data */ }
  let last = null;
  function paint() {
    const d = read();
    $('#customWrap').hidden = d.role !== 'custom';
    last = GDG.signature.build(d);
    $('#sigPreview').innerHTML = last.html;
    const w = $('#sigWarn'); w.hidden = !last.warnings.length; w.innerHTML = last.warnings.map(GDG.esc).join('<br>');
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage unavailable */ }
  }
  form.addEventListener('input', paint); form.addEventListener('change', paint); paint();

  $('#copyRich').addEventListener('click', async () => {
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([last.html], { type: 'text/html' }), 'text/plain': new Blob([last.text], { type: 'text/plain' }) })]);
        GDG.toast('Signature copied. Paste it into your email settings.'); return;
      }
    } catch (e) { /* fall through */ }
    const el = $('#sigPreview'); const r = document.createRange(); r.selectNodeContents(el);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    s.removeAllRanges();
    GDG.toast(ok ? 'Signature copied. Paste it into your email settings.' : 'Copy failed. Use Copy HTML or the .docx template.');
  });
  $('#copyHtml').addEventListener('click', () => GDG.copy(last.html, 'HTML copied'));
  $('#dlHtml').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob([`<!DOCTYPE html><meta charset="utf-8"><title>Email signature</title>\n${last.html}\n`], { type: 'text/html' }));
    const a = document.createElement('a'); a.href = url; a.download = 'gdg-email-signature.html'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
