/* GDG SRU · Built-in Event Registration & Digital Pass Engine
 * Powers both /events/register/ and the inline registration card inside /event.html.
 */
(() => {
  'use strict';

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));

  const safeUrl = (v) => {
    try {
      const u = new URL(String(v || ''));
      return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
    } catch {
      return '';
    }
  };

  const ICONS = {
    calendar: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
    pin: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>',
    mic: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>',
    copy: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
    print: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'
  };

  const whenText = (value, timezone = 'Asia/Kolkata') => {
    if (!value) return 'Date to be announced';
    try {
      return new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
        timeZone: timezone
      }).format(new Date(value));
    } catch {
      return new Date(value).toLocaleString();
    }
  };

  const dateBadgeParts = (value, timezone = 'Asia/Kolkata') => {
    if (!value) return { month: 'TBA', day: '··' };
    try {
      const d = new Date(value);
      const month = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: timezone }).format(d).toUpperCase();
      const day = new Intl.DateTimeFormat('en-US', { day: '2-digit', timeZone: timezone }).format(d);
      return { month, day };
    } catch {
      return { month: 'EVENT', day: '·' };
    }
  };

  const inferAccent = (event) => {
    const raw = String(event?.accent_color || '').toLowerCase();
    if (['blue', 'red', 'yellow', 'green'].includes(raw)) return raw;
    const cat = String(event?.category || '').toLowerCase();
    if (/ai|ml|data|cloud|web|flutter|android/.test(cat)) return 'blue';
    if (/hack|build|jam|code/.test(cat)) return 'green';
    if (/design|ui|ux|speaker|talk/.test(cat)) return 'yellow';
    return 'blue';
  };

  const makeCalUrl = (e) => {
    if (!e || !e.start_at) return '';
    try {
      const start = new Date(e.start_at);
      const end = e.end_at ? new Date(e.end_at) : new Date(start.getTime() + 2 * 3600000);
      const fmt = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
      const title = encodeURIComponent(e.title || 'GDG SRU Event');
      const details = encodeURIComponent((e.summary || e.description || '') + '\n\nGDG on Campus · SR University');
      const location = encodeURIComponent(e.venue || e.join_link || (e.event_mode === 'virtual' ? 'Online Session' : 'SR University, Warangal'));
      return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${fmt(start)}/${fmt(end)}&details=${details}&location=${location}`;
    } catch {
      return '';
    }
  };

  const ensureQrReady = () => {
    if (window.GDGQR?.svg) return Promise.resolve(true);
    return new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = '/assets/js/qr-svg.js';
      s.async = true;
      s.onload = () => resolve(!!window.GDGQR?.svg);
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
  };

  const storageKey = (eventId) => `gdg_reg_pass_v1_${eventId}`;
  const loadSavedPass = (eventId) => {
    try {
      const raw = localStorage.getItem(storageKey(eventId));
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const savePass = (eventId, data) => {
    try {
      localStorage.setItem(storageKey(eventId), JSON.stringify(data));
    } catch (_) {}
  };
  const clearPass = (eventId) => {
    try {
      localStorage.removeItem(storageKey(eventId));
    } catch (_) {}
  };

  function normalizeQuestions(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .map((q, idx) => {
        if (!q || !String(q.label || '').trim()) return null;
        const id = String(q.id || `q_${idx + 1}`).trim();
        const type = ['text', 'textarea', 'select', 'checkbox'].includes(q.type) ? q.type : 'text';
        const options = Array.isArray(q.options)
          ? q.options.map((o) => String(o).trim()).filter(Boolean)
          : String(q.options || '').split(',').map((o) => o.trim()).filter(Boolean);
        return {
          id,
          label: String(q.label).trim(),
          type,
          required: !!q.required,
          placeholder: String(q.placeholder || '').trim(),
          options
        };
      })
      .filter(Boolean);
  }

  function renderCustomField(q, idx) {
    const inputId = `reg-cq-${idx}`;
    const reqAttr = q.required ? ' required' : '';
    const reqMark = q.required ? ' <span class="reg-req" aria-hidden="true">*</span>' : '';

    if (q.type === 'textarea') {
      return `
        <div class="reg-field">
          <label for="${inputId}">${esc(q.label)}${reqMark}</label>
          <textarea id="${inputId}" name="cq_${esc(q.id)}" data-qid="${esc(q.id)}" rows="3" placeholder="${esc(q.placeholder || 'Your answer…')}"${reqAttr}></textarea>
        </div>`;
    }
    if (q.type === 'select') {
      return `
        <div class="reg-field">
          <label for="${inputId}">${esc(q.label)}${reqMark}</label>
          <select id="${inputId}" name="cq_${esc(q.id)}" data-qid="${esc(q.id)}"${reqAttr}>
            <option value="">Choose an option…</option>
            ${q.options.map((o) => `<option value="${esc(o)}">${esc(o)}</option>`).join('')}
          </select>
        </div>`;
    }
    if (q.type === 'checkbox') {
      return `
        <div class="reg-field">
          <label class="reg-check" for="${inputId}">
            <input id="${inputId}" type="checkbox" name="cq_${esc(q.id)}" data-qid="${esc(q.id)}"${reqAttr}>
            <span>${esc(q.label)}${reqMark}</span>
          </label>
        </div>`;
    }
    return `
      <div class="reg-field">
        <label for="${inputId}">${esc(q.label)}${reqMark}</label>
        <input id="${inputId}" type="text" name="cq_${esc(q.id)}" data-qid="${esc(q.id)}" placeholder="${esc(q.placeholder || 'Your answer…')}"${reqAttr}>
      </div>`;
  }

  function renderSummaryCard(event, regCount) {
    const tz = event.timezone || 'Asia/Kolkata';
    const banner = safeUrl(event.banner_url || event.image_url);
    const accent = inferAccent(event);
    const modeName = event.event_mode === 'virtual' ? 'Online Session' : (event.event_mode === 'hybrid' ? 'Hybrid Session' : 'In-Person');
    const venueText = event.venue || (event.join_link || event.online_url ? 'Online' : modeName);
    const speakerName = event.speakers || event.speaker || '';
    const dateStr = whenText(event.start_at, tz);
    const badge = dateBadgeParts(event.start_at, tz);
    const cap = Number(event.max_capacity) > 0 ? Number(event.max_capacity) : null;
    const taken = Math.max(0, Number(regCount || 0));
    const left = cap != null ? Math.max(0, cap - taken) : null;
    const pct = cap ? Math.min(100, Math.max(taken > 0 ? 3 : 0, Math.round((taken / cap) * 100))) : 0;
    const extRsvp = safeUrl(event.rsvp_url || event.registration_url);

    const coverHtml = banner
      ? `
        <div class="reg-poster-cover has-image">
          <img src="${esc(banner)}" alt="${esc(event.title)} poster" loading="lazy">
          <div class="reg-poster-scrim"></div>
          <div class="reg-date-stamp" aria-hidden="true"><span>${esc(badge.month)}</span><strong>${esc(badge.day)}</strong></div>
          <div class="reg-poster-overlay">
            <div class="reg-badges">
              <span class="reg-pill reg-pill-glass">${esc(event.category || 'Workshop')}</span>
              <span class="reg-pill reg-pill-glass">${esc(modeName)}</span>
            </div>
          </div>
        </div>`
      : `
        <div class="reg-poster-cover is-art" data-accent="${esc(accent)}">
          <div class="reg-poster-mesh" aria-hidden="true"></div>
          <div class="reg-poster-orbs" aria-hidden="true"><i></i><i></i><i></i></div>
          <div class="reg-poster-top">
            <div class="reg-badges">
              <span class="reg-pill reg-pill-glass">${esc(event.category || 'Workshop')}</span>
              <span class="reg-pill reg-pill-glass">${esc(modeName)}</span>
            </div>
            <div class="reg-date-stamp" aria-hidden="true"><span>${esc(badge.month)}</span><strong>${esc(badge.day)}</strong></div>
          </div>
          <div class="reg-poster-title-wrap">
            <span class="reg-poster-org">GDG ON CAMPUS · SRU</span>
            <h2 class="reg-poster-title">${esc(event.title)}</h2>
          </div>
        </div>`;

    return `
      <aside class="reg-summary-card">
        ${coverHtml}
        <div class="reg-summary-body">
          ${banner ? `<h2 class="reg-summary-title">${esc(event.title)}</h2>` : ''}
          ${event.summary ? `<p class="reg-summary-desc">${esc(event.summary)}</p>` : ''}
          <ul class="reg-spec-list">
            <li>
              <span class="reg-spec-icon">${ICONS.calendar}</span>
              <div><small>Date &amp; Time (IST)</small><b>${esc(dateStr)}</b></div>
            </li>
            <li>
              <span class="reg-spec-icon">${ICONS.pin}</span>
              <div><small>Venue</small><b>${esc(venueText)}</b></div>
            </li>
            ${speakerName ? `
            <li>
              <span class="reg-spec-icon">${ICONS.mic}</span>
              <div><small>Speaker</small><b>${esc(speakerName)}</b></div>
            </li>` : ''}
          </ul>
          ${cap ? `
            <div class="reg-seat-card" aria-label="${left} of ${cap} seats open">
              <div class="reg-seat-head">
                <span>Seat Availability</span>
                <strong>${left === 0 ? 'Full' : `${left} / ${cap} open`}</strong>
              </div>
              <div class="reg-seat-track"><div class="reg-seat-fill" style="width:${pct}%"></div></div>
            </div>` : (taken > 0 ? `<div class="reg-seat-card"><div class="reg-seat-head"><span>Registered Attendees</span><strong>${taken} confirmed</strong></div></div>` : '')}
          ${event.slug || extRsvp ? `
          <div class="reg-summary-links">
            ${event.slug ? `<a class="reg-btn reg-btn-ghost" href="/event.html?slug=${encodeURIComponent(event.slug)}">Full Event Details →</a>` : ''}
            ${extRsvp ? `<a class="reg-btn reg-btn-ghost" href="${esc(extRsvp)}" target="_blank" rel="noopener noreferrer">Official GDG Portal ↗</a>` : ''}
          </div>` : ''}
        </div>
      </aside>`;
  }

  async function renderConfirmationPass(container, passData, event, onRegisterAnother) {
    await ensureQrReady();
    const tz = event?.timezone || passData?.event?.timezone || 'Asia/Kolkata';
    const title = event?.title || passData?.event?.title || 'GDG SRU Event';
    const startAt = event?.start_at || passData?.event?.start_at;
    const venue = event?.venue || passData?.event?.venue || (event?.event_mode === 'virtual' ? 'Online Session' : 'SR University');
    const modeName = event?.event_mode === 'virtual' ? 'Online Session' : (event?.event_mode === 'hybrid' ? 'Hybrid Session' : 'In-Person · Campus');
    const joinLink = safeUrl(event?.join_link || event?.online_url || passData?.event?.join_link);
    const calUrl = makeCalUrl(event || passData?.event);
    const code = passData.ticket_code || 'GDGREG-PASS';
    const qrHtml = window.GDGQR?.svg
      ? window.GDGQR.svg(code, { dark: '#18181b', light: '#ffffff', border: 2 })
      : '';

    container.innerHTML = `
      <article class="reg-ticket" role="region" aria-label="Event Registration Pass">
        <div class="reg-ticket-stripe" aria-hidden="true"></div>
        <div class="reg-ticket-top">
          <div class="reg-ticket-hero">
            <div class="reg-ticket-pills">
              <span class="reg-ticket-badge">${ICONS.check} ${passData.already_registered ? 'Pass Retrieved' : 'Registration Confirmed'}</span>
              ${event?.category ? `<span class="reg-ticket-cat">${esc(event.category)}</span>` : ''}
            </div>
            <h3>${esc(title)}</h3>
            <p class="reg-ticket-when">${esc(whenText(startAt, tz))} · ${esc(venue)}</p>
          </div>
          ${qrHtml ? `
          <div class="reg-ticket-qr-wrap">
            <div class="reg-ticket-qr" title="Scan at door check-in">${qrHtml}</div>
            <span>SCAN AT CHECK-IN</span>
          </div>` : ''}
        </div>

        <div class="reg-ticket-seam" aria-hidden="true"><span></span></div>

        <div class="reg-ticket-body">
          <div class="reg-ticket-grid">
            <div class="reg-ticket-cell">
              <small>Pass Code</small>
              <strong class="reg-ticket-code">${esc(code)}</strong>
            </div>
            <div class="reg-ticket-cell">
              <small>Attendee</small>
              <strong>${esc(passData.attendee_name)}${passData.roll_no ? ` <span class="reg-ticket-roll">${esc(passData.roll_no)}</span>` : ''}</strong>
            </div>
            <div class="reg-ticket-cell reg-ticket-email-cell">
              <small>Registered Email</small>
              <strong class="reg-ticket-email">${esc(passData.attendee_email)}</strong>
            </div>
            <div class="reg-ticket-cell">
              <small>Entry Format</small>
              <strong>${esc(modeName)}</strong>
            </div>
          </div>

          <div class="reg-ticket-actions">
            <div class="reg-ticket-actions-main">
              <button type="button" class="reg-btn reg-btn-primary" data-reg-copy>${ICONS.copy} <span>Copy Pass Code</span></button>
              ${calUrl ? `<a class="reg-btn reg-btn-outline" href="${esc(calUrl)}" target="_blank" rel="noopener noreferrer">+ Google Calendar</a>` : ''}
              <button type="button" class="reg-btn reg-btn-outline" data-reg-print>${ICONS.print} <span>Print / Save</span></button>
              ${joinLink ? `<a class="reg-btn reg-btn-outline" href="${esc(joinLink)}" target="_blank" rel="noopener noreferrer">Join Online ↗</a>` : ''}
            </div>
            <button type="button" class="reg-btn reg-btn-link" data-reg-another>Register another person</button>
          </div>
        </div>
      </article>`;

    container.querySelector('[data-reg-copy]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const span = btn.querySelector('span');
      try {
        await navigator.clipboard.writeText(code);
        if (span) span.textContent = 'Copied!';
        setTimeout(() => { if (span) span.textContent = 'Copy Pass Code'; }, 2000);
      } catch (_) {}
    });

    container.querySelector('[data-reg-print]')?.addEventListener('click', () => window.print());
    container.querySelector('[data-reg-another]')?.addEventListener('click', () => {
      clearPass(event.id);
      if (onRegisterAnother) onRegisterAnother();
    });
  }

  async function mountRegistrationWidget(mountEl, opts) {
    const {
      client,
      event,
      events = [],
      regCounts = {},
      showEventSelector = false,
      onEventChange = null,
      onPassReady = null,
      heading = 'Attendee Details'
    } = opts;

    if (!mountEl) return;

    if (!event) {
      mountEl.innerHTML = `
        <div class="reg-form-card reg-empty-card">
          <h3>No open event registrations right now</h3>
          <p class="reg-muted">Upcoming workshops, study jams, and chapter events will open for registration here soon. Browse past sessions or join our Discord to stay updated.</p>
          <div class="reg-submit-row">
            <a class="reg-btn reg-btn-primary" href="/events/">Browse Events Calendar →</a>
            <a class="reg-btn reg-btn-outline" href="https://discord.gg/htSJMNcdZs" target="_blank" rel="noopener noreferrer">Join Community Discord ↗</a>
          </div>
        </div>`;
      return;
    }

    const now = Date.now();
    const startTs = event.start_at ? new Date(event.start_at).getTime() : NaN;
    const endTs = event.end_at ? new Date(event.end_at).getTime() : startTs;
    const isPast = !isNaN(endTs) && endTs < now;
    const cap = Number(event.max_capacity) > 0 ? Number(event.max_capacity) : null;
    const taken = Math.max(0, Number(regCounts[event.id] || 0));
    const isFull = cap != null && taken >= cap;
    const regEnabled = event.registration_enabled !== false;
    const extRsvp = safeUrl(event.rsvp_url || event.registration_url);
    const questions = normalizeQuestions(event.custom_questions);

    const eventSelectorHtml = showEventSelector && events.length > 1 ? `
      <div class="reg-field reg-event-picker">
        <label for="reg-event-select">Event</label>
        <select id="reg-event-select">
          ${events.map((ev) => {
            const evEnd = ev.end_at ? new Date(ev.end_at).getTime() : (ev.start_at ? new Date(ev.start_at).getTime() : NaN);
            const evPast = !isNaN(evEnd) && evEnd < now;
            return `<option value="${esc(ev.slug)}" ${ev.id === event.id ? 'selected' : ''}>${esc(ev.title)}${ev.start_at ? ` · ${whenText(ev.start_at, ev.timezone || 'Asia/Kolkata')}` : ''}${evPast ? ' (Completed)' : ''}</option>`;
          }).join('')}
        </select>
      </div>` : '';

    const existingPass = loadSavedPass(event.id);
    if (existingPass && existingPass.ticket_code) {
      if (onPassReady) {
        await onPassReady(existingPass);
        return;
      }
      mountEl.innerHTML = `<div class="reg-pass-wrap">${eventSelectorHtml ? `<div class="reg-form-card reg-picker-only">${eventSelectorHtml}</div>` : ''}<div data-pass-slot></div></div>`;
      if (showEventSelector && events.length > 1) {
        mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => onEventChange?.(ev.target.value));
      }
      await renderConfirmationPass(
        mountEl.querySelector('[data-pass-slot]'),
        existingPass,
        event,
        () => mountRegistrationWidget(mountEl, opts)
      );
      return;
    }

    if (isPast) {
      mountEl.innerHTML = `
        <div class="reg-form-card">
          ${eventSelectorHtml}
          <span class="reg-pill">Completed Session</span>
          <h3>Registration is closed</h3>
          <p class="reg-muted">This session has already taken place. If you attended, you can claim your certificate or review session materials.</p>
          <div class="reg-submit-row">
            ${event.certificates_ready ? '<a class="reg-btn reg-btn-primary" href="/certificates/">Claim Certificate →</a>' : ''}
            ${event.resource_url ? `<a class="reg-btn reg-btn-outline" href="${esc(safeUrl(event.resource_url))}" target="_blank" rel="noopener noreferrer">Slides &amp; Code ↗</a>` : ''}
            <a class="reg-btn reg-btn-outline" href="/events/">Browse Upcoming Events</a>
          </div>
        </div>`;
      mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => onEventChange?.(ev.target.value));
      return;
    }

    if (!regEnabled) {
      mountEl.innerHTML = `
        <div class="reg-form-card">
          ${eventSelectorHtml}
          <span class="reg-pill reg-pill-blue">External Portal RSVP</span>
          <h3>Register via Official Chapter Portal</h3>
          <p class="reg-muted">Registrations for this event are hosted on Google's official GDG community platform.</p>
          <div class="reg-submit-row">
            <a class="reg-btn reg-btn-primary" href="${esc(extRsvp || 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/')}" target="_blank" rel="noopener noreferrer">RSVP on Official Portal ↗</a>
          </div>
        </div>`;
      mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => onEventChange?.(ev.target.value));
      return;
    }

    if (isFull) {
      mountEl.innerHTML = `
        <div class="reg-form-card">
          ${eventSelectorHtml}
          <span class="reg-pill reg-pill-red">Seats Full (${taken}/${cap})</span>
          <h3>All seats have been filled</h3>
          <p class="reg-muted">This session has reached its maximum seat capacity. Follow our Discord for spot openings or future cohorts.</p>
          <div class="reg-submit-row">
            <a class="reg-btn reg-btn-primary" href="https://discord.gg/htSJMNcdZs" target="_blank" rel="noopener noreferrer">Join Community Discord ↗</a>
            ${extRsvp ? `<a class="reg-btn reg-btn-outline" href="${esc(extRsvp)}" target="_blank" rel="noopener noreferrer">Check Official GDG Portal ↗</a>` : ''}
          </div>
        </div>`;
      mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => onEventChange?.(ev.target.value));
      return;
    }

    mountEl.innerHTML = `
      <form class="reg-form-card" id="gdg-event-reg-form" novalidate>
        ${eventSelectorHtml}
        <div class="reg-form-head">
          <div class="reg-form-head-copy">
            <h3>${esc(heading)}</h3>
            <p class="reg-muted">Enter your details to reserve your seat and generate your QR check-in pass.</p>
          </div>
          ${cap ? `<span class="reg-live-pill"><i aria-hidden="true"></i>${cap - taken} seats left</span>` : ''}
        </div>

        <div class="reg-fields-2col">
          <div class="reg-field">
            <label for="reg-name">Full Name <span class="reg-req" aria-hidden="true">*</span></label>
            <input id="reg-name" name="attendee_name" type="text" required minlength="2" maxlength="120" autocomplete="name" placeholder="e.g. Asha Rao">
          </div>

          <div class="reg-field">
            <label for="reg-roll">Roll Number <span class="reg-opt">(optional)</span></label>
            <input id="reg-roll" name="roll_no" type="text" maxlength="40" placeholder="e.g. 26BCE1001">
          </div>
        </div>

        <div class="reg-field">
          <label for="reg-email">Email Address <span class="reg-req" aria-hidden="true">*</span></label>
          <input id="reg-email" name="attendee_email" type="email" required maxlength="160" autocomplete="email" placeholder="e.g. asha@sru.edu.in">
          <span class="reg-field-hint">Used for your QR entry pass and post-event certificate lookup.</span>
        </div>

        ${questions.length ? `
          <div class="reg-custom-section">
            <span class="reg-section-kicker">Event Questions</span>
            ${questions.map(renderCustomField).join('')}
          </div>` : ''}

        <div class="reg-status-msg" id="reg-status-msg" role="alert" hidden></div>

        <div class="reg-submit-row">
          <button type="submit" class="reg-btn reg-btn-primary reg-btn-full" id="reg-submit-btn">Reserve Seat &amp; Get QR Pass →</button>
          ${extRsvp ? `<a class="reg-btn reg-btn-outline" href="${esc(extRsvp)}" target="_blank" rel="noopener noreferrer">Official GDG Portal ↗</a>` : ''}
        </div>
        <p class="reg-form-foot">Instant QR check-in pass · Free for SR University students</p>
      </form>`;

    mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => onEventChange?.(ev.target.value));

    const form = mountEl.querySelector('#gdg-event-reg-form');
    const msgEl = mountEl.querySelector('#reg-status-msg');
    const submitBtn = mountEl.querySelector('#reg-submit-btn');

    const showErr = (txt) => {
      msgEl.hidden = false;
      msgEl.textContent = txt;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      msgEl.hidden = true;

      const name = String(form.elements.attendee_name?.value || '').trim().replace(/\s+/g, ' ');
      const email = String(form.elements.attendee_email?.value || '').trim().toLowerCase();
      const roll = String(form.elements.roll_no?.value || '').trim().toUpperCase();

      if (name.length < 2 || name.length > 120) {
        form.elements.attendee_name?.focus();
        return showErr('Please enter your full name (2 to 120 characters).');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        form.elements.attendee_email?.focus();
        return showErr('Please enter a valid email address.');
      }

      const answers = {};
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        const field = form.querySelector(`[data-qid="${CSS.escape(q.id)}"]`);
        let val = '';
        if (q.type === 'checkbox') {
          val = field?.checked ? 'Yes' : '';
        } else {
          val = String(field?.value || '').trim();
        }
        if (q.required && !val) {
          field?.focus();
          return showErr(`Please complete: ${q.label}`);
        }
        if (val) answers[q.id] = val;
      }

      if (!client) {
        return showErr('Registration service is offline right now. Please try again in a moment.');
      }

      const origHtml = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Generating your QR pass…';

      try {
        const { data, error } = await client.rpc('register_for_event', {
          p_event_id: event.id,
          p_name: name,
          p_email: email,
          p_roll_no: roll || null,
          p_answers: answers
        });

        if (error) {
          const msg = String(error.message || '');
          if (/register_for_event|does not exist|schema cache|42883/i.test(msg)) {
            return showErr('On-site registration table is not yet set up in Supabase. Organizers: please run the event registrations SQL migration.');
          }
          return showErr(msg || 'Could not complete registration. Please try again.');
        }

        if (!data || data.ok === false) {
          return showErr(data?.message || 'Registration could not be completed. Please check your details.');
        }

        regCounts[event.id] = (regCounts[event.id] || 0) + (data.already_registered ? 0 : 1);
        savePass(event.id, data);

        if (onPassReady) {
          await onPassReady(data);
          return;
        }

        await renderConfirmationPass(
          mountEl,
          data,
          event,
          () => mountRegistrationWidget(mountEl, opts)
        );
      } catch (err) {
        showErr(err?.message || 'Network error while submitting registration. Please try again.');
      } finally {
        if (submitBtn.isConnected) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = origHtml;
        }
      }
    });
  }

  function renderSwitcherBar(events, selected, now) {
    if (!events || events.length <= 1) return '';
    const openUpcoming = events.filter((ev) => {
      const endTs = ev.end_at ? new Date(ev.end_at).getTime() : (ev.start_at ? new Date(ev.start_at).getTime() : NaN);
      return (isNaN(endTs) || endTs >= now) && ev.registration_enabled !== false;
    });
    const showPills = openUpcoming.length > 1;
    const pillEvents = showPills ? openUpcoming.slice(0, 3) : [];
    const showDropdown = events.length > pillEvents.length;

    return `
      <div class="reg-switcher-bar" role="region" aria-label="Switch event">
        ${showPills ? `
          <div class="reg-switcher-pills">
            ${pillEvents.map((ev) => {
              const b = dateBadgeParts(ev.start_at, ev.timezone || 'Asia/Kolkata');
              const active = ev.id === selected.id;
              return `<button type="button" class="reg-switch-pill${active ? ' is-active' : ''}" data-reg-switch="${esc(ev.slug)}" aria-pressed="${active}">
                <span class="reg-switch-date">${esc(b.month)} ${esc(b.day)}</span>
                <span class="reg-switch-name">${esc(ev.title)}</span>
              </button>`;
            }).join('')}
          </div>` : ''}
        ${showDropdown ? `
          <label class="reg-switch-select-wrap">
            <span>${showPills ? 'All sessions' : 'Switch session'}</span>
            <select id="reg-top-event-select" aria-label="Select another event">
              ${events.map((ev) => {
                const evEnd = ev.end_at ? new Date(ev.end_at).getTime() : (ev.start_at ? new Date(ev.start_at).getTime() : NaN);
                const evPast = !isNaN(evEnd) && evEnd < now;
                return `<option value="${esc(ev.slug)}" ${ev.id === selected.id ? 'selected' : ''}>${esc(ev.title)}${evPast ? ' · Completed' : ''}</option>`;
              }).join('')}
            </select>
          </label>` : ''}
      </div>`;
  }

  async function renderDedicatedRegistrationPage({ client, root, events = [], regCounts = {}, initialSlug = '' }) {
    const mount = root.querySelector('#gdg-event-register-root') || root;
    const now = Date.now();

    const sortedEvents = [...events].sort((a, b) => new Date(a.start_at || 0) - new Date(b.start_at || 0));
    const openUpcoming = sortedEvents.filter((ev) => {
      const endTs = ev.end_at ? new Date(ev.end_at).getTime() : (ev.start_at ? new Date(ev.start_at).getTime() : NaN);
      const isPast = !isNaN(endTs) && endTs < now;
      return !isPast && ev.registration_enabled !== false;
    });

    const findInitial = () => {
      if (initialSlug) {
        const bySlug = sortedEvents.find((ev) => ev.slug === initialSlug || ev.id === initialSlug);
        if (bySlug) return bySlug;
      }
      return openUpcoming.find((ev) => ev.pinned_next_session || ev.event_tier === 'flagship') || openUpcoming[0] || sortedEvents[0] || null;
    };

    let selected = findInitial();

    const selectSlug = (newSlug) => {
      const next = sortedEvents.find((ev) => ev.slug === newSlug);
      if (!next) return;
      selected = next;
      try {
        history.replaceState({}, '', `/events/register/?slug=${encodeURIComponent(next.slug)}`);
      } catch (_) {}
      draw();
    };

    const setHeaderCopy = (ev, passMode) => {
      const eyebrow = root.querySelector('[data-reg-kicker], .page-intro .eyebrow, .page-intro .cap');
      const heading = root.querySelector('[data-reg-h1], .page-intro h1');
      const lead = root.querySelector('[data-reg-lead], .page-intro .lead');
      if (eyebrow) eyebrow.textContent = `${String(ev.category || 'EVENT').toUpperCase()} · ${passMode ? 'DIGITAL PASS' : 'REGISTRATION'}`;
      if (heading) heading.innerHTML = passMode ? `You&#39;re <em>in.</em>` : `Reserve your <em>seat.</em>`;
      if (lead) {
        lead.textContent = passMode
          ? `Your digital pass for ${ev.title} is ready for check-in.`
          : `Save your spot for ${ev.title} and get an instant QR entry pass.`;
      }
    };

    const bindSwitcher = () => {
      mount.querySelectorAll('[data-reg-switch]').forEach((btn) => {
        btn.addEventListener('click', () => selectSlug(btn.getAttribute('data-reg-switch')));
      });
      mount.querySelector('#reg-top-event-select')?.addEventListener('change', (ev) => selectSlug(ev.target.value));
    };

    const showCenteredPass = async (passData, shouldScroll = false) => {
      setHeaderCopy(selected, true);
      const switcherHtml = renderSwitcherBar(sortedEvents, selected, now);
      mount.innerHTML = `${switcherHtml}<div class="reg-pass-stage" data-pass-stage></div>`;
      bindSwitcher();
      await renderConfirmationPass(
        mount.querySelector('[data-pass-stage]'),
        passData,
        selected,
        () => draw()
      );
      if (shouldScroll) {
        try {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (_) {}
      }
    };

    const draw = async () => {
      if (!selected) {
        mount.innerHTML = '';
        await mountRegistrationWidget(mount, { client, event: null, events: [] });
        return;
      }

      document.title = `Register · ${selected.title} · GDG SRU`;
      const saved = loadSavedPass(selected.id);
      if (saved && saved.ticket_code) {
        await showCenteredPass(saved, false);
        return;
      }

      setHeaderCopy(selected, false);
      const switcherHtml = renderSwitcherBar(sortedEvents, selected, now);
      mount.innerHTML = `
        ${switcherHtml}
        <div class="reg-grid">
          <div class="reg-summary-col" data-reg-summary-slot>
            ${renderSummaryCard(selected, regCounts[selected.id] || 0)}
          </div>
          <div class="reg-form-col" data-reg-form-slot></div>
        </div>`;
      bindSwitcher();

      const formSlot = mount.querySelector('[data-reg-form-slot]');
      await mountRegistrationWidget(formSlot, {
        client,
        event: selected,
        events: sortedEvents,
        regCounts,
        showEventSelector: false,
        heading: 'Attendee Details',
        onEventChange: selectSlug,
        onPassReady: (data) => showCenteredPass(data, true)
      });
    };

    await draw();
  }

  window.GDGEventRegister = {
    mountRegistrationWidget,
    renderDedicatedRegistrationPage,
    renderSummaryCard,
    normalizeQuestions
  };
})();
