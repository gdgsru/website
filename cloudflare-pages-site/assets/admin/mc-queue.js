/* Mission Control → Community Queue
 * Reviews student UX queues created by 20261223120000_student_ux_features.sql:
 *   - Pending Project & Blog submissions (community_submissions)
 *   - Broken / outdated link reports (resource_link_reports)
 *   - Anonymous workshop topic suggestions & votes (topic_suggestions)
 *   - Event waitlist entries (event_waitlist)
 */
(() => {
  'use strict';
  const MC = window.MC;
  const { $, $$, esc, safeUrl, setWorkspace, toast, confirmDialog, authErrorText, audit, when } = MC;
  const sb = () => MC.sb;

  const missingTable = (err) => /does not exist|schema cache|42P01/i.test(String(err?.message || err || ''));

  async function renderQueue() {
    setWorkspace('Community Queue', '<p class="muted">Loading submissions, link reports, topic votes, and waitlists…</p>');
    let activeTab = 'submissions';

    const draw = async () => {
      setWorkspace('Community Queue', `
        <p class="admin-lead">Review student project/blog submissions, broken resource reports, workshop topic votes, and full-event waitlists.</p>
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:18px" role="tablist">
          ${[
            ['submissions', 'Submissions'],
            ['reports', 'Link Reports'],
            ['topics', 'Topic Suggestions'],
            ['waitlist', 'Event Waitlists']
          ].map(([k, lbl]) => `<button type="button" class="${activeTab === k ? '' : 'button-outline'}" data-q-tab="${k}" role="tab" aria-selected="${activeTab === k}">${lbl}</button>`).join('')}
        </div>
        <div id="mc-queue-body"><p class="muted">Loading…</p></div>
      `);

      $$('[data-q-tab]').forEach((b) => b.addEventListener('click', () => { activeTab = b.dataset.qTab; draw(); }));
      const body = $('#mc-queue-body');
      if (!body) return;

      if (activeTab === 'submissions') {
        const { data, error } = await sb().from('community_submissions').select('*').order('created_at', { ascending: false }).limit(100);
        if (error) {
          body.innerHTML = `<section class="admin-panel"><p class="muted">${missingTable(error) ? 'Run migration 20261223120000_student_ux_features.sql in Supabase SQL Editor to enable the Community Queue.' : esc(authErrorText(error))}</p></section>`;
          return;
        }
        if (!data?.length) {
          body.innerHTML = '<section class="admin-panel"><p class="muted">No student project or blog submissions yet.</p></section>';
          return;
        }
        body.innerHTML = `<ul class="mc-list">${data.map((r) => `
          <li class="mc-item">
            <div class="mc-item-main">
              <b>${esc(r.title)}</b>
              <small>${esc(r.kind.toUpperCase())} · By ${esc(r.author_name)} (${esc(r.author_email)}) · ${esc(when(r.created_at))}</small>
              <p style="margin:6px 0 0;font-size:13.5px">${esc(r.description)}</p>
              <span class="mc-tags">
                <span class="status s-${r.status === 'approved' ? 'published' : r.status === 'rejected' ? 'cancelled' : 'draft'}">${esc(r.status)}</span>
                ${(r.tags || []).map((t) => `<span class="tag">${esc(t)}</span>`).join('')}
                ${safeUrl(r.url) ? `<a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener" class="tag blue">Open Link ↗</a>` : ''}
                ${safeUrl(r.repo_url) ? `<a href="${esc(safeUrl(r.repo_url))}" target="_blank" rel="noopener" class="tag">GitHub ↗</a>` : ''}
              </span>
            </div>
            <div class="mc-item-actions">
              ${r.kind === 'blog' ? `<button type="button" class="button-outline" data-sub-copy="${esc(r.id)}">Copy Draft</button>` : ''}
              ${r.status !== 'approved' ? `<button type="button" class="button-outline" data-sub-act="approved" data-id="${esc(r.id)}">Approve</button>` : ''}
              ${r.status !== 'rejected' ? `<button type="button" class="button-outline danger" data-sub-act="rejected" data-id="${esc(r.id)}">Reject</button>` : ''}
              <button type="button" class="mc-icon-btn" data-sub-del="${esc(r.id)}" title="Delete">✕</button>
            </div>
          </li>`).join('')}</ul>`;

        $$('[data-sub-copy]').forEach((b) => b.addEventListener('click', async () => {
          const item = data.find((x) => x.id === b.dataset.subCopy);
          if (!item) return;
          const draft = `# ${item.title}\n\nBy ${item.author_name}\n\n${item.description}${item.url ? `\n\nReference: ${item.url}` : ''}`;
          try { await navigator.clipboard.writeText(draft); toast('Copied Markdown draft! Open Blog → New blog post to paste & publish.', true); }
          catch { toast('Could not copy to clipboard.'); }
        }));
        $$('[data-sub-act]').forEach((b) => b.addEventListener('click', async () => {
          const st = b.dataset.subAct, id = b.dataset.id;
          const { error: uErr } = await sb().from('community_submissions').update({ status: st, reviewed_at: new Date().toISOString() }).eq('id', id);
          if (uErr) return toast(authErrorText(uErr));
          await audit('update', 'community_submissions', `${id}:${st}`);
          toast(`Marked ${st}.`, true);
          draw();
        }));
        $$('[data-sub-del]').forEach((b) => b.addEventListener('click', async () => {
          if (!(await confirmDialog({ title: 'Delete submission?', body: 'This cannot be undone.', confirm: 'Delete', danger: true }))) return;
          const { error: dErr } = await sb().from('community_submissions').delete().eq('id', b.dataset.subDel);
          if (dErr) return toast(authErrorText(dErr));
          toast('Deleted.', true);
          draw();
        }));
        return;
      }

      if (activeTab === 'reports') {
        const { data, error } = await sb().from('resource_link_reports').select('*').order('created_at', { ascending: false }).limit(100);
        if (error) {
          body.innerHTML = `<section class="admin-panel"><p class="muted">${missingTable(error) ? 'Run migration 20261223120000_student_ux_features.sql to enable Link Reports.' : esc(authErrorText(error))}</p></section>`;
          return;
        }
        if (!data?.length) {
          body.innerHTML = '<section class="admin-panel"><p class="muted">No broken or outdated resource link reports right now.</p></section>';
          return;
        }
        body.innerHTML = `<ul class="mc-list">${data.map((r) => `
          <li class="mc-item">
            <div class="mc-item-main">
              <b>${esc(r.resource_title)}</b>
              <small>${esc(r.reason.replace('_', ' '))} · ${esc(when(r.created_at))}</small>
              ${r.note ? `<p style="margin:6px 0 0;font-size:13.5px">${esc(r.note)}</p>` : ''}
              <span class="mc-tags">
                <span class="status s-${r.status === 'resolved' ? 'published' : r.status === 'dismissed' ? 'archived' : 'draft'}">${esc(r.status)}</span>
                ${safeUrl(r.resource_url) ? `<a href="${esc(safeUrl(r.resource_url))}" target="_blank" rel="noopener" class="tag blue">Check URL ↗</a>` : ''}
              </span>
            </div>
            <div class="mc-item-actions">
              ${r.status === 'open' ? `<button type="button" class="button-outline" data-rep-act="resolved" data-id="${esc(r.id)}">Resolve</button><button type="button" class="button-outline" data-rep-act="dismissed" data-id="${esc(r.id)}">Dismiss</button>` : ''}
            </div>
          </li>`).join('')}</ul>`;

        $$('[data-rep-act]').forEach((b) => b.addEventListener('click', async () => {
          const { error: uErr } = await sb().from('resource_link_reports').update({ status: b.dataset.repAct }).eq('id', b.dataset.id);
          if (uErr) return toast(authErrorText(uErr));
          toast(`Report ${b.dataset.repAct}.`, true);
          draw();
        }));
        return;
      }

      if (activeTab === 'topics') {
        const { data, error } = await sb().from('topic_suggestions').select('*').order('votes', { ascending: false }).order('created_at', { ascending: false }).limit(100);
        if (error) {
          body.innerHTML = `<section class="admin-panel"><p class="muted">${missingTable(error) ? 'Run migration 20261223120000_student_ux_features.sql to enable Topic Suggestions.' : esc(authErrorText(error))}</p></section>`;
          return;
        }
        if (!data?.length) {
          body.innerHTML = '<section class="admin-panel"><p class="muted">No workshop topic suggestions yet.</p></section>';
          return;
        }
        body.innerHTML = `<ul class="mc-list">${data.map((r) => `
          <li class="mc-item">
            <div class="mc-item-main">
              <b>${esc(r.title)}</b>
              <small>${esc(r.track)} · ▲ ${Number(r.votes || 0)} votes · ${esc(when(r.created_at))}</small>
              <span class="mc-tags"><span class="status s-${r.status === 'planned' ? 'published' : r.status === 'hidden' ? 'cancelled' : 'draft'}">${esc(r.status)}</span></span>
            </div>
            <div class="mc-item-actions">
              <button type="button" class="button-outline" data-top-act="planned" data-id="${esc(r.id)}">Plan</button>
              <button type="button" class="button-outline" data-top-act="done" data-id="${esc(r.id)}">Done</button>
              <button type="button" class="button-outline" data-top-act="hidden" data-id="${esc(r.id)}">Hide</button>
            </div>
          </li>`).join('')}</ul>`;

        $$('[data-top-act]').forEach((b) => b.addEventListener('click', async () => {
          const { error: uErr } = await sb().from('topic_suggestions').update({ status: b.dataset.topAct }).eq('id', b.dataset.id);
          if (uErr) return toast(authErrorText(uErr));
          toast(`Updated to ${b.dataset.topAct}.`, true);
          draw();
        }));
        return;
      }

      if (activeTab === 'waitlist') {
        const [{ data, error }, { data: evs }] = await Promise.all([
          sb().from('event_waitlist').select('*').order('created_at', { ascending: true }).limit(250),
          sb().from('events').select('id,title')
        ]);
        if (error) {
          body.innerHTML = `<section class="admin-panel"><p class="muted">${missingTable(error) ? 'Run migration 20261223120000_student_ux_features.sql to enable Event Waitlists.' : esc(authErrorText(error))}</p></section>`;
          return;
        }
        const evMap = Object.fromEntries((evs || []).map((e) => [e.id, e.title]));
        if (!data?.length) {
          body.innerHTML = '<section class="admin-panel"><p class="muted">No students on any event waitlist right now.</p></section>';
          return;
        }
        body.innerHTML = `<ul class="mc-list">${data.map((r) => `
          <li class="mc-item">
            <div class="mc-item-main">
              <b>${esc(r.attendee_name)}${r.roll_no ? ` · ${esc(r.roll_no)}` : ''}</b>
              <small>${esc(evMap[r.event_id] || 'Event')} · ${esc(r.attendee_email)} · ${esc(when(r.created_at))}</small>
              <span class="mc-tags"><span class="status s-${r.status === 'invited' || r.status === 'converted' ? 'published' : 'draft'}">${esc(r.status)}</span></span>
            </div>
            <div class="mc-item-actions">
              ${r.status === 'waiting' ? `<button type="button" class="button-outline" data-wl-act="invited" data-id="${esc(r.id)}">Mark Invited</button>` : ''}
              <button type="button" class="mc-icon-btn" data-wl-del="${esc(r.id)}" title="Remove">✕</button>
            </div>
          </li>`).join('')}</ul>`;

        $$('[data-wl-act]').forEach((b) => b.addEventListener('click', async () => {
          const { error: uErr } = await sb().from('event_waitlist').update({ status: b.dataset.wlAct }).eq('id', b.dataset.id);
          if (uErr) return toast(authErrorText(uErr));
          toast('Waitlist status updated.', true);
          draw();
        }));
        $$('[data-wl-del]').forEach((b) => b.addEventListener('click', async () => {
          if (!(await confirmDialog({ title: 'Remove waitlist entry?', body: 'Remove this student from the waitlist?', confirm: 'Remove', danger: true }))) return;
          const { error: dErr } = await sb().from('event_waitlist').delete().eq('id', b.dataset.wlDel);
          if (dErr) return toast(authErrorText(dErr));
          toast('Removed.', true);
          draw();
        }));
      }
    };

    await draw();
  }

  MC.pages = MC.pages || {};
  MC.pages['community-queue'] = renderQueue;
})();
