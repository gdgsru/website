/* GDG SRU · Brand Portal — Live Mission Control Data Sync Bar
 * Connects Certificate Studio, Letterhead Studio, Poster Studio, and Email Signature
 * directly to live Mission Control Team Directory & Events tables.
 */
(function () {
  'use strict';
  const bp = window.GDGBrandPortal;
  if (!bp) return;

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function fmtDate(iso) {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
    } catch (_) { return ''; }
  }

  async function copyText(text, btn, okLabel) {
    try { await navigator.clipboard.writeText(text); } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;top:-999px;opacity:0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (__) {}
      ta.remove();
    }
    if (btn) {
      const prev = btn.textContent;
      btn.textContent = okLabel || 'Copied!';
      setTimeout(() => { btn.textContent = prev; }, 1600);
    }
  }

  function makeBar(title, bodyHtml) {
    const bar = document.createElement('section');
    bar.setAttribute('aria-label', 'Mission Control live data sync');
    bar.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9000;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;max-width:340px;width:calc(100vw - 32px)';
    bar.innerHTML = `
      <div id="mc-sync-pop" hidden style="margin-bottom:8px;background:#fff;color:#202124;border:1px solid #dadce0;border-radius:14px;padding:14px;box-shadow:0 16px 36px -14px rgba(0,0,0,.28);max-height:58vh;overflow:auto">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
          <b style="font-size:13px">${esc(title)}</b>
          <button type="button" id="mc-sync-close" style="border:0;background:transparent;color:#5f6368;font-size:16px;cursor:pointer;line-height:1">&times;</button>
        </div>
        ${bodyHtml}
      </div>
      <div style="display:flex;justify-content:flex-end">
        <button type="button" id="mc-sync-fab" style="display:inline-flex;align-items:center;gap:7px;padding:9px 14px;border:0;border-radius:999px;background:#1a73e8;color:#fff;font-size:12.5px;font-weight:600;cursor:pointer;box-shadow:0 8px 20px -8px rgba(26,115,232,.75)">
          <span style="width:7px;height:7px;border-radius:99px;background:#34a853;border:1px solid rgba(255,255,255,.7)"></span>
          MC Live Sync
        </button>
      </div>`;
    document.body.appendChild(bar);
    const pop = bar.querySelector('#mc-sync-pop');
    bar.querySelector('#mc-sync-fab').onclick = () => { pop.hidden = !pop.hidden; };
    bar.querySelector('#mc-sync-close').onclick = () => { pop.hidden = true; };
    return bar;
  }

  async function mountForPage() {
    try { await bp.ready; } catch (_) { return; }
    const page = document.body?.dataset?.page || '';
    if (!['signature', 'certificate', 'letterhead', 'poster', 'editor'].includes(page)) return;

    if (page === 'editor') {
      const [events, team] = await Promise.all([
        bp.getEvents().catch(() => []),
        bp.getTeamMembers().catch(() => [])
      ]);
      const bar = makeBar('SRU Quick Copy for Editor', `
        <p style="margin:0 0 8px;font-size:12px;color:#5f6368">Click to copy official SRU text or live event details to paste into the Asset Editor.</p>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
          <button type="button" data-qcopy="GDG on Campus SR University" style="padding:5px 9px;border:1px solid #dadce0;border-radius:7px;background:#fff;color:#202124;font-size:11.5px;font-weight:600;cursor:pointer">Chapter Name</button>
          <button type="button" data-qcopy="#GDGOnCampus" style="padding:5px 9px;border:1px solid #dadce0;border-radius:7px;background:#fff;color:#202124;font-size:11.5px;font-weight:600;cursor:pointer">#GDGOnCampus</button>
          <button type="button" data-qcopy="https://gdgsru.pages.dev" style="padding:5px 9px;border:1px solid #dadce0;border-radius:7px;background:#fff;color:#202124;font-size:11.5px;font-weight:600;cursor:pointer">Website</button>
          <button type="button" data-qcopy="gdg@sru.edu.in" style="padding:5px 9px;border:1px solid #dadce0;border-radius:7px;background:#fff;color:#202124;font-size:11.5px;font-weight:600;cursor:pointer">Email</button>
        </div>
        ${events.length ? `<div style="font-size:11px;font-weight:700;color:#5f6368;text-transform:uppercase;margin:8px 0 4px">Events</div>
          <div style="display:flex;flex-direction:column;gap:5px">${events.slice(0, 5).map((e) => `<button type="button" data-qcopy="${esc(`${e.title}${e.start_at ? ` · ${fmtDate(e.start_at)}` : ''}${e.venue ? ` · ${e.venue}` : ''}`)}" style="text-align:left;padding:6px 8px;border:1px solid #e8eaed;border-radius:7px;background:#f8f9fa;color:#202124;font-size:11.5px;cursor:pointer"><b>${esc(e.title)}</b><br><span style="color:#5f6368">${esc(fmtDate(e.start_at))}</span></button>`).join('')}</div>` : ''}
        ${team.length ? `<div style="font-size:11px;font-weight:700;color:#5f6368;text-transform:uppercase;margin:10px 0 4px">Team (${team.length})</div>
          <div style="display:flex;flex-direction:column;gap:4px">${team.slice(0, 8).map((m) => `<button type="button" data-qcopy="${esc(`${m.full_name} — ${m.role || 'Team'}`)}" style="text-align:left;padding:5px 8px;border:1px solid #e8eaed;border-radius:7px;background:#fff;color:#202124;font-size:11.5px;cursor:pointer">${esc(m.full_name)} <span style="color:#5f6368">· ${esc(m.role || '')}</span></button>`).join('')}</div>` : ''}`);
      bar.querySelectorAll('[data-qcopy]').forEach((b) => {
        b.onclick = () => copyText(b.dataset.qcopy, b, 'Copied!');
      });
      return;
    }

    if (page === 'signature') {
      const team = await bp.getTeamMembers();
      if (!team.length) return;
      const bar = makeBar('Fill from Team Directory', `
        <p style="margin:0 0 8px;font-size:12px;color:#5f6368">Pick a member to pre-fill this email signature with SRU defaults.</p>
        <select id="mc-sig-pick" style="width:100%;padding:8px 10px;border:1px solid #dadce0;border-radius:8px;font-size:12.5px;margin-bottom:8px">
          <option value="">Choose team member…</option>
          ${team.map((m, i) => `<option value="${i}">${esc(m.full_name)} — ${esc(m.role || m.department || 'Team')}</option>`).join('')}
        </select>
        <button type="button" id="mc-sig-apply" style="width:100%;padding:8px 12px;border:0;border-radius:8px;background:#1a73e8;color:#fff;font-size:12.5px;font-weight:600;cursor:pointer">Fill signature form</button>`);
      bar.querySelector('#mc-sig-apply').onclick = () => {
        const idx = bar.querySelector('#mc-sig-pick').value;
        if (idx === '') return;
        const m = team[Number(idx)];
        const form = document.getElementById('sigForm');
        if (!form || !m) return;
        form.elements.name.value = m.full_name || '';
        form.elements.campus.value = 'SR University';
        if (m.email) form.elements.email.value = m.email;
        if (!form.elements.website.value) form.elements.website.value = 'https://gdgsru.pages.dev';
        if (/organizer|lead/i.test(m.role || '')) {
          if (m.role && !/^organizer$/i.test(m.role.trim())) {
            form.elements.role.value = 'custom';
            form.elements.customRole.value = m.role;
          } else {
            form.elements.role.value = 'organizer';
          }
        } else if (m.role) {
          form.elements.role.value = 'custom';
          form.elements.customRole.value = m.role;
        }
        form.dispatchEvent(new Event('input', { bubbles: true }));
        form.dispatchEvent(new Event('change', { bubbles: true }));
        bar.querySelector('#mc-sync-pop').hidden = true;
      };
      return;
    }

    if (page === 'certificate') {
      const events = await bp.getEvents();
      if (!events.length) return;
      const bar = makeBar('Sync Event & Attendance', `
        <p style="margin:0 0 8px;font-size:12px;color:#5f6368">Select an event to copy details or checked-in attendee names for batch PDFs.</p>
        <select id="mc-ev-pick" style="width:100%;padding:8px 10px;border:1px solid #dadce0;border-radius:8px;font-size:12.5px;margin-bottom:8px">
          ${events.map((e, i) => `<option value="${i}">${esc(e.title)}${e.start_at ? ` · ${esc(fmtDate(e.start_at))}` : ''}</option>`).join('')}
        </select>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" id="mc-ev-meta" style="flex:1;padding:7px 10px;border:1px solid #dadce0;border-radius:8px;background:#fff;color:#202124;font-size:12px;font-weight:600;cursor:pointer">Copy Title &amp; Date</button>
          <button type="button" id="mc-ev-names" style="flex:1;padding:7px 10px;border:0;border-radius:8px;background:#188038;color:#fff;font-size:12px;font-weight:600;cursor:pointer">Copy Attendees</button>
        </div>
        <div id="mc-ev-msg" style="margin-top:8px;font-size:11.5px;color:#5f6368"></div>`);
      bar.querySelector('#mc-ev-meta').onclick = (evBtn) => {
        const e = events[Number(bar.querySelector('#mc-ev-pick').value)];
        if (!e) return;
        const txt = `${e.title}\n${fmtDate(e.start_at)}${e.venue ? ` · ${e.venue}` : ''}`;
        copyText(txt, evBtn.currentTarget, 'Copied!');
      };
      bar.querySelector('#mc-ev-names').onclick = async (evBtn) => {
        const msgEl = bar.querySelector('#mc-ev-msg');
        const e = events[Number(bar.querySelector('#mc-ev-pick').value)];
        if (!e) return;
        msgEl.textContent = 'Loading checked-in names…';
        const names = await bp.getEventAttendees(e.id);
        if (!names.length) {
          msgEl.textContent = 'No checked-in attendees found yet for this event.';
          return;
        }
        await copyText(names.join('\n'), evBtn.currentTarget, `Copied ${names.length}!`);
        msgEl.textContent = `${names.length} attendee names copied (one per line). Paste directly into the batch list.`;
      };
      return;
    }

    // letterhead & poster: live SRU team directory quick copy
    const team = await bp.getTeamMembers();
    if (!team.length) return;
    const bar = makeBar('Live SRU Team Roster', `
      <p style="margin:0 0 8px;font-size:12px;color:#5f6368">${team.length} active members from Mission Control. Click Copy for any name/role.</p>
      <div style="display:flex;flex-direction:column;gap:6px">
        ${team.map((m, i) => `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;border:1px solid #e8eaed;border-radius:8px">
            <div style="min-width:0">
              <div style="font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(m.full_name)}</div>
              <div style="font-size:11px;color:#5f6368;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(m.role || '')}${m.department ? ` · ${esc(m.department)}` : ''}</div>
            </div>
            <button type="button" data-copy-tm="${i}" style="flex:none;padding:4px 8px;border:1px solid #dadce0;border-radius:6px;background:#fff;color:#202124;font-size:11px;font-weight:600;cursor:pointer">Copy</button>
          </div>`).join('')}
      </div>`);
    bar.querySelectorAll('[data-copy-tm]').forEach((b) => {
      b.onclick = () => {
        const m = team[Number(b.dataset.copyTm)];
        copyText(`${m.full_name} — ${m.role || 'Team Member'}${m.department ? ` (${m.department})` : ''}`, b, 'Copied!');
      };
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountForPage);
  else mountForPage();
})();
