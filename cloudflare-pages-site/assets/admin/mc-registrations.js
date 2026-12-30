/* Mission Control -> Event Registrations Manager */
(() => {
  'use strict';
  const MC = window.MC;
  const sb = () => MC.sb;
  const { $, $$, esc, icon, toast, adminMessage, authErrorText, audit, setWorkspace, confirmDialog, when } = MC;

  function csvCell(val) {
    let s = String(val ?? '').replace(/\r\n/g, '\n');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  async function renderRegistrations(route) {
    const preEventId = route?.params?.event || '';

    // Load events (with graceful fallback if migration hasn't added custom_questions/max_capacity yet)
    let events = [];
    let schemaReady = true;
    const evRes = await sb()
      .from('events')
      .select('id,title,slug,start_at,end_at,status,registration_enabled,max_capacity,custom_questions')
      .order('start_at', { ascending: false });

    if (evRes.error && (evRes.error.code === '42703' || /column .* does not exist|schema cache/i.test(evRes.error.message || ''))) {
      schemaReady = false;
      const legacyEv = await sb()
        .from('events')
        .select('id,title,slug,start_at,end_at,status')
        .order('start_at', { ascending: false });
      if (legacyEv.error) throw legacyEv.error;
      events = legacyEv.data || [];
    } else if (evRes.error) {
      throw evRes.error;
    } else {
      events = evRes.data || [];
    }

    const defaultEventId = preEventId && events.some((e) => e.id === preEventId)
      ? preEventId
      : (events.find((e) => e.status === 'published')?.id || events[0]?.id || '');

    let selectedEventId = defaultEventId;
    let registrations = [];
    let tableMissing = false;

    const loadRegs = async (eventId) => {
      if (!eventId) { registrations = []; return; }
      const pageSize = 1000;
      const all = [];
      for (let from = 0; from < 20000; from += pageSize) {
        const r = await sb()
          .from('event_registrations')
          .select('id,event_id,attendee_name,attendee_email,roll_no,custom_answers,ticket_code,status,checked_in,checked_in_at,registered_at')
          .eq('event_id', eventId)
          .order('registered_at', { ascending: false })
          .range(from, from + pageSize - 1);

        if (r.error) {
          if (r.error.code === '42P01' || r.error.code === 'PGRST205' || /relation .* does not exist|could not find the table/i.test(r.error.message || '')) {
            tableMissing = true;
            registrations = [];
            return;
          }
          throw r.error;
        }
        const chunk = r.data || [];
        all.push(...chunk);
        if (chunk.length < pageSize) break;
      }
      registrations = all;
    };

    await loadRegs(selectedEventId);

    const draw = () => {
      const ev = events.find((e) => e.id === selectedEventId) || null;
      const questions = Array.isArray(ev?.custom_questions) ? ev.custom_questions : [];
      const activeRegs = registrations.filter((r) => r.status !== 'cancelled');
      const confirmedCount = registrations.filter((r) => r.status === 'confirmed').length;
      const checkedInCount = activeRegs.filter((r) => r.checked_in).length;
      const cap = ev?.max_capacity ? Number(ev.max_capacity) : null;
      const left = cap != null ? Math.max(0, cap - confirmedCount) : null;
      const regUrl = ev?.slug ? `${location.origin}/events/register/?slug=${encodeURIComponent(ev.slug)}` : `${location.origin}/events/register/`;

      const setupNotice = (!schemaReady || tableMissing) ? `
        <div class="mc-sync-banner" style="background:rgba(251,188,4,0.12);border:1px solid rgba(251,188,4,0.45);border-radius:12px;padding:14px 18px;margin-bottom:16px">
          <b>Database Migration Required</b>
          <p class="muted small" style="margin:6px 0 0;line-height:1.5">
            Run <code>supabase/migrations/20261215120000_event_registrations.sql</code> in the Supabase SQL Editor to enable on-site event registrations, custom questions, capacity limits, and pass check-in.
          </p>
        </div>` : '';

      const kpiHtml = ev ? `
        <div class="mc-summary-bar" style="margin-bottom:14px">
          <div class="mc-sum-item ok"><span class="mc-sum-dot green"></span><span class="mc-sum-val">${confirmedCount}</span><span class="mc-sum-label">Confirmed</span></div>
          <div class="mc-sum-item"><span class="mc-sum-dot" style="background:#4285f4"></span><span class="mc-sum-val">${checkedInCount}</span><span class="mc-sum-label">Checked In</span></div>
          ${cap != null ? `<div class="mc-sum-item warn"><span class="mc-sum-dot yellow"></span><span class="mc-sum-val">${left} / ${cap}</span><span class="mc-sum-label">Seats Left</span></div>` : ''}
          <div class="mc-sum-item"><span class="mc-sum-dot gray"></span><span class="mc-sum-val">${registrations.filter((r) => r.status === 'cancelled').length}</span><span class="mc-sum-label">Cancelled</span></div>
        </div>` : '';

      setWorkspace('Registrations', `
        <p class="mc-lead">View attendee registrations, inspect custom question responses, export CSV rosters, check in passes at the door, and sync directly to Attendance &amp; Certificates.</p>
        ${setupNotice}
        <section class="admin-panel">
          <div style="display:flex;gap:12px;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;margin-bottom:14px">
            <label style="flex:1 1 280px;margin:0">Event
              <select id="reg-admin-event">
                ${events.length ? events.map((e) => `<option value="${esc(e.id)}" ${e.id === selectedEventId ? 'selected' : ''}>${esc(e.title)}${e.start_at ? ` · ${esc(when(e.start_at))}` : ''}</option>`).join('') : '<option value="">No events yet</option>'}
              </select>
            </label>
            ${ev ? `
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
                <button type="button" class="button-outline" id="reg-copy-link">${icon('copy')}Copy registration link</button>
                <button type="button" class="button-outline" id="reg-open-form">${icon('ext')}Open form</button>
              </div>` : ''}
          </div>
          ${kpiHtml}
        </section>

        <section class="admin-panel">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">
            <h2 class="mc-panel-title" style="margin:0;font-size:15px">Registered Attendees (<span id="reg-filtered-count">${registrations.length}</span>)</h2>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              <input type="search" id="reg-search" placeholder="Search name, email, roll, pass…" style="font-size:13px;padding:6px 10px;width:210px;min-height:34px;margin:0">
              <select id="reg-filter" style="font-size:13px;padding:6px 10px;width:auto;min-width:150px;min-height:34px;margin:0">
                <option value="active">Active (${activeRegs.length})</option>
                <option value="checked_in">Checked In (${checkedInCount})</option>
                <option value="not_checked_in">Not Checked In (${activeRegs.length - checkedInCount})</option>
                <option value="cancelled">Cancelled</option>
                <option value="all">All (${registrations.length})</option>
              </select>
              <button type="button" class="button-outline" id="reg-export-csv" ${registrations.length ? '' : 'disabled'}>Export CSV</button>
              <button type="button" class="button" id="reg-sync-att" ${activeRegs.length ? '' : 'disabled'}>${icon('check')}Sync to Attendance</button>
            </div>
          </div>

          <div class="table-wrap">
            <table style="width:100%">
              <thead>
                <tr>
                  <th>Attendee</th>
                  <th>Roll No</th>
                  <th>Pass Code</th>
                  ${questions.length ? '<th>Responses</th>' : ''}
                  <th>Check-in</th>
                  <th>Registered</th>
                  <th style="text-align:right">Actions</th>
                </tr>
              </thead>
              <tbody id="reg-tbody"></tbody>
            </table>
          </div>
        </section>
      `, ev ? `<button type="button" class="button-outline" id="reg-edit-event">${icon('edit')}Edit Event</button>` : '');

      const tbody = $('#reg-tbody');
      const countEl = $('#reg-filtered-count');
      const searchIn = $('#reg-search');
      const filterSel = $('#reg-filter');

      const filteredRows = () => {
        const q = (searchIn?.value || '').trim().toLowerCase();
        const mode = filterSel?.value || 'active';
        return registrations.filter((r) => {
          if (mode === 'active' && r.status === 'cancelled') return false;
          if (mode === 'checked_in' && (r.status === 'cancelled' || !r.checked_in)) return false;
          if (mode === 'not_checked_in' && (r.status === 'cancelled' || r.checked_in)) return false;
          if (mode === 'cancelled' && r.status !== 'cancelled') return false;
          if (!q) return true;
          const ansBlob = r.custom_answers ? JSON.stringify(r.custom_answers).toLowerCase() : '';
          return `${r.attendee_name} ${r.attendee_email} ${r.roll_no || ''} ${r.ticket_code} ${ansBlob}`.toLowerCase().includes(q);
        });
      };

      const renderRows = () => {
        const list = filteredRows();
        if (countEl) countEl.textContent = String(list.length);
        if (!list.length) {
          tbody.innerHTML = `<tr><td colspan="${questions.length ? 7 : 6}" style="text-align:center;color:var(--ink-3);padding:24px">${registrations.length ? 'No attendees match your filter.' : 'No registrations yet for this event.'}</td></tr>`;
          return;
        }
        tbody.innerHTML = list.map((r) => {
          const ans = r.custom_answers && typeof r.custom_answers === 'object' ? r.custom_answers : {};
          const ansCells = questions.map((q) => {
            const v = ans[q.id];
            return v ? `<div style="font-size:12px;line-height:1.35"><span class="muted">${esc(q.label)}:</span> <b>${esc(v)}</b></div>` : '';
          }).filter(Boolean).join('') || Object.entries(ans).map(([k, v]) => `<div style="font-size:12px"><span class="muted">${esc(k)}:</span> <b>${esc(v)}</b></div>`).join('');

          const statusTag = r.status === 'cancelled'
            ? '<span class="status s-cancelled">Cancelled</span>'
            : (r.checked_in
              ? '<span class="cert-badge" style="background:#e6f4ea;color:#137333;padding:3px 8px;border-radius:999px;font-size:11.5px;font-weight:600">✓ Checked in</span>'
              : `<button type="button" class="button-outline" data-reg-checkin="${esc(r.id)}" style="padding:3px 10px;font-size:12px">Check in</button>`);

          return `<tr>
            <td>
              <b>${esc(r.attendee_name)}</b>
              <div class="muted small">${esc(r.attendee_email)}</div>
            </td>
            <td>${r.roll_no ? `<code>${esc(r.roll_no)}</code>` : '<span class="muted small">—</span>'}</td>
            <td><code style="font-size:12px">${esc(r.ticket_code)}</code></td>
            ${questions.length ? `<td>${ansCells || '<span class="muted small">—</span>'}</td>` : ''}
            <td>${statusTag}</td>
            <td><small class="muted">${esc(new Date(r.registered_at).toLocaleDateString('en-IN'))}</small></td>
            <td style="text-align:right;white-space:nowrap">
              ${r.status !== 'cancelled'
                ? `<button type="button" class="button-outline" data-reg-cancel="${esc(r.id)}" style="padding:2px 8px;font-size:11.5px">Cancel</button>`
                : `<button type="button" class="button-outline" data-reg-restore="${esc(r.id)}" style="padding:2px 8px;font-size:11.5px">Restore</button>`
              }
              <button type="button" class="button-outline" data-reg-del="${esc(r.id)}" style="padding:2px 8px;font-size:11.5px;color:#d93025;border-color:#fad2cf">Delete</button>
            </td>
          </tr>`;
        }).join('');
      };

      renderRows();
      searchIn?.addEventListener('input', renderRows);
      filterSel?.addEventListener('change', renderRows);

      $('#reg-admin-event')?.addEventListener('change', async (e) => {
        selectedEventId = e.target.value;
        await loadRegs(selectedEventId);
        draw();
      });

      $('#reg-copy-link')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(regUrl);
          toast('Registration page link copied!', true);
        } catch {
          toast(regUrl);
        }
      });

      $('#reg-open-form')?.addEventListener('click', () => {
        window.open(regUrl, '_blank', 'noopener');
      });

      $('#reg-edit-event')?.addEventListener('click', () => {
        if (ev?.id) MC.go('events', {}, ev.id);
      });

      $('#reg-export-csv')?.addEventListener('click', () => {
        const rows = filteredRows();
        if (!rows.length) return toast('Nothing to export.');
        const headers = ['Name', 'Roll No', 'Email', 'Pass Code', 'Status', 'Checked In', 'Checked In At', 'Registered At', ...questions.map((q) => q.label)];
        const lines = [headers.map(csvCell).join(',')];
        rows.forEach((r) => {
          const ans = r.custom_answers || {};
          lines.push([
            r.attendee_name,
            r.roll_no || '',
            r.attendee_email,
            r.ticket_code,
            r.status,
            r.checked_in ? 'Yes' : 'No',
            r.checked_in_at || '',
            r.registered_at || '',
            ...questions.map((q) => ans[q.id] ?? '')
          ].map(csvCell).join(','));
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${ev?.slug || 'event'}-registrations.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
        toast(`Exported ${rows.length} registrations.`, true);
      });

      $('#reg-sync-att')?.addEventListener('click', async () => {
        if (!selectedEventId) return;
        const onlyCheckedIn = checkedInCount > 0;
        const ok = await confirmDialog({
          title: 'Sync Registrations to Attendance',
          body: onlyCheckedIn
            ? `Copy ${checkedInCount} checked-in registrant(s) into the Attendance roster as "attended" so certificates can be claimed?`
            : `No attendees are checked in yet. Copy all ${confirmedCount} confirmed registrant(s) into the Attendance roster as "attended"?`,
          confirm: 'Sync to Attendance'
        });
        if (!ok) return;
        const res = await sb().rpc('sync_registrations_to_attendance', {
          p_event_id: selectedEventId,
          p_only_checked_in: onlyCheckedIn
        });
        if (res.error) return toast(authErrorText(res.error));
        await audit('sync_registrations', 'attendance_records', selectedEventId);
        toast(`Synced ${res.data?.synced || 0} attendees into Attendance!`, true);
      });

      tbody.addEventListener('click', async (e) => {
        const chkBtn = e.target.closest('[data-reg-checkin]');
        if (chkBtn) {
          const id = chkBtn.dataset.regCheckin;
          chkBtn.disabled = true;
          const r = await sb().rpc('admin_check_in_registration', { p_event_id: selectedEventId, p_ticket_or_reg_id: id });
          if (r.error || !r.data?.ok) {
            chkBtn.disabled = false;
            return toast(r.error ? authErrorText(r.error) : (r.data?.message || 'Check-in failed.'));
          }
          await audit('check_in', 'event_registrations', id);
          toast(`Checked in ${r.data.attendee_name} & synced to Attendance!`, true);
          await loadRegs(selectedEventId);
          draw();
          return;
        }

        const cancelBtn = e.target.closest('[data-reg-cancel]');
        if (cancelBtn) {
          const id = cancelBtn.dataset.regCancel;
          const r = await sb().from('event_registrations').update({ status: 'cancelled' }).eq('id', id);
          if (r.error) return toast(authErrorText(r.error));
          toast('Registration cancelled.', true);
          await loadRegs(selectedEventId);
          draw();
          return;
        }

        const restoreBtn = e.target.closest('[data-reg-restore]');
        if (restoreBtn) {
          const id = restoreBtn.dataset.regRestore;
          const r = await sb().from('event_registrations').update({ status: 'confirmed' }).eq('id', id);
          if (r.error) return toast(authErrorText(r.error));
          toast('Registration restored.', true);
          await loadRegs(selectedEventId);
          draw();
          return;
        }

        const delBtn = e.target.closest('[data-reg-del]');
        if (delBtn) {
          if (!(await confirmDialog({ title: 'Delete registration?', body: 'This permanently deletes this registration record.', confirm: 'Delete', danger: true }))) return;
          const id = delBtn.dataset.regDel;
          const r = await sb().from('event_registrations').delete().eq('id', id);
          if (r.error) return toast(authErrorText(r.error));
          await audit('delete', 'event_registrations', id);
          toast('Deleted.', true);
          await loadRegs(selectedEventId);
          draw();
        }
      });
    };

    draw();
  }

  MC.pages.registrations = renderRegistrations;
})();
