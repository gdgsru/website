/* Mission Control → Chapter Operations Overview
 * Styled to match the clean editorial design from admin_panel.zip,
 * backed 100% by live Supabase queries & RBAC permissions.
 */
(() => {
  'use strict';
  const MC = window.MC;
  const { esc, when, until, ago, icon, go, pipeline, eventFacts } = MC;
  const NOUN = {
    events: 'event', event_registrations: 'event registration', team_members: 'team member',
    team_departments: 'department', blog_entries: 'blog post', resources: 'resource',
    projects: 'project', site_settings: 'setting', attendance_records: 'attendance',
    certificates: 'certificate', certificate_configs: 'certificate setup',
    admin_whitelist_emails: 'organizer access', leaderboard_periods: 'leaderboard period',
    sponsored_leaderboards: 'sponsored board'
  };
  const VERB = {
    create: 'Created', update: 'Updated', delete: 'Deleted', check_in: 'Checked in',
    sync_registrations: 'Synced registrations for', import_html_team: 'Imported roster for',
    sync_team: 'Synced roster for', reorder: 'Reordered'
  };

  function computeAttention(d) {
    const out = [], now = Date.now(), day = 864e5;
    const live = d.events.filter((e) => e.status === 'published');
    const upcoming = live.filter((e) => e.start_at && new Date(e.start_at) > now).sort((a, b) => new Date(a.start_at) - new Date(b.start_at));
    if (upcoming.length && !live.some((e) => e.pinned_next_session)) {
      out.push({ lvl: 'warn', t: 'No event is pinned as Next Session', s: `The home page countdown is empty. "${upcoming[0].title}" is next.`, a: 'Pin it', r: ['events', {}, upcoming[0].id] });
    }
    upcoming.filter((e) => new Date(e.start_at) - now < 7 * day && e.registration_enabled === false && !e.registration_url).forEach((e) => {
      out.push({ lvl: 'warn', t: `${e.title} has no registration link`, s: `Starts ${until(e.start_at)}.`, a: 'Add link', r: ['events', {}, e.id] });
    });
    d.events.filter((e) => e.status === 'draft' && e.start_at && new Date(e.start_at) > now && new Date(e.start_at) - now < 14 * day).forEach((e) => {
      out.push({ lvl: 'warn', t: `Publish “${e.title}”`, s: `Starts ${until(e.start_at)} and is still in draft.`, a: 'Review', r: ['events', {}, e.id] });
    });
    live.filter((e) => (e.end_at || e.start_at) && new Date(e.end_at || e.start_at) < now && !(d.facts[e.id]?.attended)).slice(0, 3).forEach((e) => {
      out.push({ lvl: 'info', t: `Import attendance for “${e.title}”`, s: 'Event completed with no attendance list yet.', a: 'Import', r: ['attendance', { event: e.id }] });
    });
    d.events.filter((e) => (d.facts[e.id]?.attended) && !d.facts[e.id].cert && e.status !== 'cancelled').slice(0, 3).forEach((e) => {
      out.push({ lvl: 'info', t: `Open certificates for “${e.title}”`, s: `${d.facts[e.id].attended} attended. Claims page is closed.`, a: 'Set up', r: ['certificates', { event: e.id }] });
    });
    const noPhoto = d.team.filter((m) => m.status === 'published' && !m.photo_url);
    if (noPhoto.length) out.push({ lvl: 'info', t: `${noPhoto.length} team profile${noPhoto.length === 1 ? '' : 's'} missing photo`, s: noPhoto.slice(0, 3).map((m) => m.name).join(', '), a: 'Open team', r: ['team', { filter: 'nophoto' }] });
    const drafts = d.team.filter((m) => m.status === 'draft');
    if (drafts.length) out.push({ lvl: 'info', t: `${drafts.length} team draft${drafts.length === 1 ? '' : 's'} hidden`, s: 'Publish when ready to appear on /team/.', a: 'Review', r: ['team', { filter: 'draft' }] });
    if (!d.periods.some((p) => p.enabled)) out.push({ lvl: 'info', t: 'No leaderboard period is scoring', s: 'Enable a period to start awarding points.', a: 'Open', r: ['leaderboard'] });
    return out;
  }

  MC.pages.overview = async () => {
    const q = (p) => p.then((r) => r, () => ({ data: [], count: 0 }));
    const [ev, team, certs, blog, res, per, log, regCountRes, attCountRes] = await Promise.all([
      q(MC.sb.from('events').select('id,title,status,start_at,end_at,pinned_next_session,featured,registration_enabled,registration_url,venue,accent_color').order('start_at', { ascending: false }).limit(200)),
      q(MC.sb.from('team_members').select('id,name,status,photo_url')),
      q(MC.sb.from('event_certificates').select('event_id,claims_enabled')),
      q(MC.sb.from('blog_entries').select('id', { count: 'exact', head: true })),
      q(MC.sb.from('resources').select('id', { count: 'exact', head: true })),
      q(MC.sb.from('leaderboard_periods').select('id,enabled,published')),
      q(MC.sb.from('audit_logs').select('action,table_name,record_id,created_at').order('created_at', { ascending: false }).limit(8)),
      q(MC.sb.from('event_registrations').select('id', { count: 'exact', head: true }).neq('status', 'cancelled')),
      q(MC.sb.from('attendance_records').select('id', { count: 'exact', head: true }).eq('attendance_status', 'attended'))
    ]);

    const events = ev.data || [];
    const facts = await eventFacts(events, certs.data);
    const d = { events, facts, team: team.data || [], periods: per.data || [] };
    const items = computeAttention(d);
    const liveEvents = events.filter((e) => e.status === 'published');
    const totalRegistered = typeof regCountRes.count === 'number'
      ? regCountRes.count
      : Object.values(facts).reduce((s, f) => s + (Number(f?.registered) || 0), 0);
    const totalAttended = typeof attCountRes.count === 'number'
      ? attCountRes.count
      : Object.values(facts).reduce((s, f) => s + (Number(f?.attended) || 0), 0);
    const blogCount = typeof blog.count === 'number' ? blog.count : (blog.data || []).length;
    const resourceCount = typeof res.count === 'number' ? res.count : (res.data || []).length;
    const certsOpen = (certs.data || []).filter((c) => c.claims_enabled).length;
    const publishedTeam = d.team.filter((m) => m.status === 'published').length;
    const completedEvents = liveEvents.filter((e) => e.end_at ? new Date(e.end_at).getTime() < Date.now() : (e.start_at ? new Date(e.start_at).getTime() < Date.now() : false)).length;
    const goalTotal = Math.max(6, liveEvents.length);
    const goalPct = Math.min(100, Math.round((completedEvents / goalTotal) * 100));

    // Update shell chrome (attention badge, goal widget, right rail)
    MC.updateChrome?.({ events, attentionCount: items.length, attentionItems: items, goalPct, goalLabel: `${completedEvents} of ${goalTotal} sessions completed` });

    // Build participation chart from most recent 4 published events (real Registered & Attended counts only)
    const chartEvents = liveEvents.slice(0, 4).reverse();
    const chartData = chartEvents.length
      ? chartEvents.map((e) => ({
          label: String(e.title || 'Event').split(/[:–-]/)[0].trim().slice(0, 12),
          reg: Number(facts[e.id]?.registered || 0),
          att: Number(facts[e.id]?.attended || 0)
        }))
      : [
          { label: 'No data', reg: 0, att: 0 }
        ];
    const maxBar = Math.max(10, ...chartData.flatMap((c) => [c.reg, c.att]));

    const kpis = [
      { id: 'registrations', label: 'Registered / Attended', val: totalAttended || totalRegistered, sub: `${totalRegistered} registered · ${totalAttended} attended`, ic: 'users', c: 'b' },
      { id: 'events', label: 'Published Events', val: liveEvents.length, sub: `${events.filter((e) => e.status === 'draft').length} in draft`, ic: 'calendar', c: 'g' },
      { id: 'team', label: 'Team Members', val: publishedTeam, sub: `${d.team.length - publishedTeam} draft profiles`, ic: 'idcard', c: 'c' },
      { id: 'certificates', label: 'Certificates Open', val: certsOpen, sub: `${blogCount} articles · ${resourceCount} resources`, ic: 'award', c: 'y' }
    ];

    const quickBtns = [
      MC.can('blog') ? `<button type="button" class="button-outline" data-go="blog" data-id="new">${icon('edit')}New Article</button>` : '',
      MC.can('certificates') ? `<button type="button" class="button-outline" data-go="certificates">${icon('award')}Certificates</button>` : '',
      MC.can('events') ? `<button type="button" class="button" data-go="events" data-id="new">${icon('plus')}New Event</button>` : ''
    ].filter(Boolean).join('');

    const alertBar = items.length
      ? `<div class="co-alert-bar" role="status">
          <span class="co-alert-msg">${icon('alert')}<span><strong>${items.length} action item${items.length === 1 ? '' : 's'} require review:</strong> ${esc(items[0].t)}</span></span>
          <button type="button" class="button-outline" id="co-scroll-queue" style="height:30px!important;min-height:30px!important;padding:0 12px!important;font-size:12.5px!important">Review Queue</button>
        </div>`
      : '';

    const activityHtml = (log.data || []).map((a) => {
      const verb = VERB[a.action] || (a.action || '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
      const noun = NOUN[a.table_name] || a.table_name || '';
      return `<li><span>${esc(verb)} ${esc(noun)}</span><time>${esc(ago(a.created_at))}</time></li>`;
    }).join('');

    MC.setWorkspace('Dashboard', `
      <div class="co-head">
        <div>
          <h2 class="co-title">Chapter Operations</h2>
          <p>GDG on Campus · SR University · Live Supabase platform overview</p>
        </div>
        <div class="co-actions">${quickBtns}</div>
      </div>

      ${alertBar}

      <div class="co-kpi-grid">
        ${kpis.map((k) => `
          <button type="button" class="co-kpi" data-go="${k.id}">
            <div class="co-kpi-top">
              <span class="co-kpi-label">${esc(k.label)}</span>
              <span class="co-kpi-ic ${k.c}">${icon(k.ic)}</span>
            </div>
            <div class="co-kpi-val">${k.val}</div>
            <div class="co-kpi-foot">
              <span>${esc(k.sub)}</span>
              <span aria-hidden="true">↗</span>
            </div>
          </button>
        `).join('')}
      </div>

      <div class="co-split">
        <section class="co-panel">
          <div class="co-panel-h">
            <h3>Event Participation</h3>
            <div class="co-legend">
              <span><i style="background:var(--p)"></i>Registered</span>
              <span><i style="background:var(--c)"></i>Attended</span>
            </div>
          </div>
          <div class="co-chart">
            <div class="co-chart-y">
              <span>${maxBar}</span>
              <span>${Math.round(maxBar * 0.75)}</span>
              <span>${Math.round(maxBar * 0.5)}</span>
              <span>${Math.round(maxBar * 0.25)}</span>
              <span>0</span>
            </div>
            <div class="co-chart-plot">
              ${chartData.map((c) => `
                <div class="co-bar-grp">
                  <div class="co-bars">
                    <i title="Registered: ${c.reg}" style="height:${c.reg > 0 ? Math.max(4, Math.round((c.reg / maxBar) * 100)) : 0}%;background:var(--p)"></i>
                    <i title="Attended: ${c.att}" style="height:${c.att > 0 ? Math.max(4, Math.round((c.att / maxBar) * 100)) : 0}%;background:var(--c)"></i>
                  </div>
                  <span class="co-bar-lbl" title="${esc(c.label)}">${esc(c.label)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </section>

        <section class="co-panel" id="co-queue-panel">
          <div class="co-panel-h">
            <h3>Chapter Health &amp; Queue</h3>
            <span style="font-size:12.5px;font-weight:600;color:var(--p)">${items.length} pending</span>
          </div>
          <div style="display:grid;gap:7px">
            <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:600;color:var(--ink)">
              <span>Season 2026 Milestone</span>
              <span style="color:var(--p);font-variant-numeric:tabular-nums">${goalPct}%</span>
            </div>
            <div class="mc-gbar"><i style="width:${goalPct}%"></i></div>
            <small class="muted">${completedEvents} of ${goalTotal} sessions completed</small>
          </div>
          <div class="co-queue">
            ${items.length
              ? items.slice(0, 4).map((it, n) => `
                  <button type="button" class="co-q-item" data-todo="${n}">
                    <span class="co-q-dot ${it.lvl === 'warn' ? 'warn' : ''}"></span>
                    <div class="co-q-txt">
                      <b>${esc(it.t)}</b>
                      <small>${esc(it.s)}</small>
                    </div>
                  </button>
                `).join('')
              : '<div style="padding:14px;border-radius:10px;background:var(--ok-soft);color:var(--ok-ink);font-size:13px;font-weight:600">✓ Everything is in order across all chapter modules.</div>'}
          </div>
        </section>
      </div>

      <div class="co-split">
        <section class="co-panel">
          <div class="co-panel-h">
            <h3>Recent &amp; Upcoming Events</h3>
            <button type="button" class="text-link" data-go="events">Manage events →</button>
          </div>
          ${events.length
            ? `<ul class="mc-rows">${events.slice(0, 6).map((e) => `<li><div><b>${esc(e.title)}</b><small>${esc(when(e.start_at))} · ${esc(e.status)}</small></div>${pipeline(e, facts[e.id])}</li>`).join('')}</ul>`
            : '<p class="muted" style="margin:0">No events yet. Click New Event to get started.</p>'}
        </section>

        <section class="co-panel">
          <div class="co-panel-h">
            <h3>Recent Activity</h3>
            ${MC.can('audit') ? '<button type="button" class="text-link" data-go="audit">View log →</button>' : ''}
          </div>
          ${activityHtml ? `<ul class="mc-feed">${activityHtml}</ul>` : '<p class="muted" style="margin:0">Changes made in Mission Control will appear here.</p>'}
        </section>
      </div>
    `);

    const ws = MC.$('#admin-workspace');
    MC.$('#co-scroll-queue', ws)?.addEventListener('click', () => {
      MC.$('#co-queue-panel', ws)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    ws.onclick = (e) => {
      const g = e.target.closest('[data-go]');
      if (g) {
        if (!MC.can(g.dataset.go === 'overview' ? null : g.dataset.go)) return;
        if (g.dataset.event) go(g.dataset.go, { event: g.dataset.event });
        else go(g.dataset.go, {}, g.dataset.id || '');
        return;
      }
      const t = e.target.closest('[data-todo]');
      if (t) {
        const r = items[+t.dataset.todo].r;
        go(r[0], r[1] || {}, r[2] || '');
      }
    };
  };
})();
