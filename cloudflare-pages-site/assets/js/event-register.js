/* GDG SRU · Built-in Event Registration & Confirmation Pass Engine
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
    const modeName = event.event_mode === 'virtual' ? 'Online Session' : (event.event_mode === 'hybrid' ? 'Hybrid Session' : 'In-Person (Campus)');
    const venueText = event.venue || (event.join_link || event.online_url ? 'Online' : modeName);
    const speakerName = event.speakers || event.speaker || '';
    const dateStr = whenText(event.start_at, tz);
    const cap = Number(event.max_capacity) > 0 ? Number(event.max_capacity) : null;
    const taken = Math.max(0, Number(regCount || 0));
    const left = cap != null ? Math.max(0, cap - taken) : null;
    const pct = cap ? Math.min(100, Math.round((taken / cap) * 100)) : 0;
    const extRsvp = safeUrl(event.rsvp_url || event.registration_url);

    return `
      <aside class="reg-summary-card">
        ${banner ? `<div class="reg-poster"><img src="${esc(banner)}" alt="${esc(event.title)} poster" loading="lazy"></div>` : ''}
        <div class="reg-summary-body">
          <div class="reg-badges">
            <span class="reg-pill reg-pill-blue">${esc(event.category || 'Community Event')}</span>
            <span class="reg-pill">${esc(modeName)}</span>
          </div>
          <h2 class="reg-summary-title">${esc(event.title)}</h2>
          ${event.summary ? `<p class="reg-summary-desc">${esc(event.summary)}</p>` : ''}
          <dl class="reg-meta-list">
            <div><dt>Date &amp; Time (IST)</dt><dd>${esc(dateStr)}</dd></div>
            <div><dt>Venue / Mode</dt><dd>${esc(venueText)}</dd></div>
            ${speakerName ? `<div><dt>Speaker(s)</dt><dd>${esc(speakerName)}</dd></div>` : ''}
            ${taken > 0 || cap ? `<div><dt>Registrations</dt><dd>${cap ? `${taken} / ${cap} seats filled (${left} left)` : `${taken} confirmed`}</dd></div>` : ''}
          </dl>
          ${cap ? `
            <div class="reg-seat-meter" aria-label="${left} of ${cap} seats left">
              <div class="reg-seat-track"><div class="reg-seat-fill" style="width:${pct}%"></div></div>
              <small>${left === 0 ? 'Capacity reached' : `${left} of ${cap} seats remaining`}</small>
            </div>` : ''}
          <div class="reg-summary-links">
            ${event.slug ? `<a class="btn o sm" href="/event.html?slug=${encodeURIComponent(event.slug)}">Full Event Details →</a>` : ''}
            ${extRsvp ? `<a class="btn o sm" href="${esc(extRsvp)}" target="_blank" rel="noopener noreferrer">Official GDG Portal ↗</a>` : ''}
          </div>
        </div>
      </aside>`;
  }

  async function renderConfirmationPass(container, passData, event, onRegisterAnother) {
    await ensureQrReady();
    const tz = event?.timezone || passData?.event?.timezone || 'Asia/Kolkata';
    const title = event?.title || passData?.event?.title || 'GDG SRU Event';
    const startAt = event?.start_at || passData?.event?.start_at;
    const venue = event?.venue || passData?.event?.venue || (event?.event_mode === 'virtual' ? 'Online Session' : 'SR University');
    const joinLink = safeUrl(event?.join_link || event?.online_url || passData?.event?.join_link);
    const calUrl = makeCalUrl(event || passData?.event);
    const code = passData.ticket_code || 'GDGREG-PASS';
    const qrHtml = window.GDGQR?.svg
      ? window.GDGQR.svg(code, { dark: '#1f1f23', light: '#ffffff', border: 2 })
      : '';

    container.innerHTML = `
      <div class="reg-pass-card" role="region" aria-label="Event Registration Pass">
        <div class="reg-pass-stripe" aria-hidden="true"></div>
        <div class="reg-pass-head">
          <div>
            <span class="reg-pass-status">✓ ${passData.already_registered ? 'Already Registered · Pass Retrieved' : 'Registration Confirmed'}</span>
            <h3>${esc(title)}</h3>
            <p class="reg-pass-sub">Show this QR pass at the event check-in desk for instant verification &amp; certificate eligibility.</p>
          </div>
          ${qrHtml ? `<div class="reg-qr-box" title="Scan at door check-in">${qrHtml}</div>` : ''}
        </div>

        <div class="reg-pass-details">
          <div><small>Attendee</small><b>${esc(passData.attendee_name)}</b></div>
          ${passData.roll_no ? `<div><small>Roll Number</small><b>${esc(passData.roll_no)}</b></div>` : ''}
          <div><small>Email</small><b>${esc(passData.attendee_email)}</b></div>
          <div><small>Pass Code</small><b class="reg-pass-code">${esc(code)}</b></div>
          <div><small>When (IST)</small><b>${esc(whenText(startAt, tz))}</b></div>
          <div><small>Location</small><b>${esc(venue)}</b></div>
        </div>

        <div class="reg-pass-actions">
          <button type="button" class="btn sm" data-reg-copy>Copy Pass Code</button>
          ${calUrl ? `<a class="btn o sm" href="${esc(calUrl)}" target="_blank" rel="noopener noreferrer">+ Add to Google Calendar</a>` : ''}
          ${joinLink ? `<a class="btn o sm" href="${esc(joinLink)}" target="_blank" rel="noopener noreferrer">Join Online Link ↗</a>` : ''}
          <button type="button" class="btn o sm" data-reg-print>Print / Save Pass</button>
          <button type="button" class="btn o sm" data-reg-another>Register another person</button>
        </div>
      </div>`;

    container.querySelector('[data-reg-copy]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      try {
        await navigator.clipboard.writeText(code);
        btn.textContent = '✓ Copied!';
        setTimeout(() => { btn.textContent = 'Copy Pass Code'; }, 2000);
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
      heading = 'Register for this event'
    } = opts;

    if (!mountEl) return;

    if (!event) {
      mountEl.innerHTML = `
        <div class="reg-form-card">
          <h3>No open event registrations right now</h3>
          <p class="reg-muted">Upcoming workshops, study jams, and chapter events will open for registration here soon. Browse past sessions or join our Discord to stay updated.</p>
          <div class="reg-pass-actions">
            <a class="btn" href="/events/">Browse Events Calendar →</a>
            <a class="btn o" href="https://discord.gg/htSJMNcdZs" target="_blank" rel="noopener noreferrer">Join Community Discord ↗</a>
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
        <label for="reg-event-select">Select Event</label>
        <select id="reg-event-select">
          ${events.map((ev) => {
            const evEnd = ev.end_at ? new Date(ev.end_at).getTime() : (ev.start_at ? new Date(ev.start_at).getTime() : NaN);
            const evPast = !isNaN(evEnd) && evEnd < now;
            return `<option value="${esc(ev.slug)}" ${ev.id === event.id ? 'selected' : ''}>${esc(ev.title)}${ev.start_at ? ` (${whenText(ev.start_at, ev.timezone || 'Asia/Kolkata')})` : ''}${evPast ? ' · Completed' : ''}</option>`;
          }).join('')}
        </select>
      </div>` : '';

    // Check if user already registered on this browser
    const existingPass = loadSavedPass(event.id);
    if (existingPass && existingPass.ticket_code) {
      mountEl.innerHTML = `<div class="reg-pass-wrap">${eventSelectorHtml ? `<div class="reg-form-card reg-picker-only">${eventSelectorHtml}</div>` : ''}<div data-pass-slot></div></div>`;
      if (showEventSelector && events.length > 1) {
        mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => {
          if (onEventChange) onEventChange(ev.target.value);
        });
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
          <div class="reg-pass-actions">
            ${event.certificates_ready ? '<a class="btn" href="/certificates/">Claim Certificate →</a>' : ''}
            ${event.resource_url ? `<a class="btn o" href="${esc(safeUrl(event.resource_url))}" target="_blank" rel="noopener noreferrer">Slides &amp; Code ↗</a>` : ''}
            <a class="btn o" href="/events/">Browse Upcoming Events</a>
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
          <div class="reg-pass-actions">
            <a class="btn" href="${esc(extRsvp || 'https://gdg.community.dev/gdg-on-campus-sr-university-warangal-india/')}" target="_blank" rel="noopener noreferrer">RSVP on Official Portal ↗</a>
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
          <div class="reg-pass-actions">
            <a class="btn" href="https://discord.gg/htSJMNcdZs" target="_blank" rel="noopener noreferrer">Join Community Discord ↗</a>
            ${extRsvp ? `<a class="btn o" href="${esc(extRsvp)}" target="_blank" rel="noopener noreferrer">Check Official GDG Portal ↗</a>` : ''}
          </div>
        </div>`;
      mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => onEventChange?.(ev.target.value));
      return;
    }

    mountEl.innerHTML = `
      <form class="reg-form-card" id="gdg-event-reg-form" novalidate>
        ${eventSelectorHtml}
        <div class="reg-form-head">
          <div>
            <h3>${esc(heading)}</h3>
            <p class="reg-muted">Enter your student details to reserve your spot and receive your check-in pass.</p>
          </div>
          ${cap ? `<span class="reg-pill reg-pill-green">${cap - taken} seats left</span>` : ''}
        </div>

        <div class="reg-fields-grid">
          <div class="reg-field">
            <label for="reg-name">Full Name <span class="reg-req" aria-hidden="true">*</span></label>
            <input id="reg-name" name="attendee_name" type="text" required minlength="2" maxlength="120" autocomplete="name" placeholder="e.g. Asha Rao">
          </div>

          <div class="reg-field">
            <label for="reg-email">Email Address <span class="reg-req" aria-hidden="true">*</span></label>
            <input id="reg-email" name="attendee_email" type="email" required maxlength="160" autocomplete="email" placeholder="e.g. asha@sru.edu.in">
          </div>

          <div class="reg-field">
            <label for="reg-roll">Roll Number / Student ID <span class="reg-opt">(recommended for certificates)</span></label>
            <input id="reg-roll" name="roll_no" type="text" maxlength="40" placeholder="e.g. 26BCE1001">
          </div>
        </div>

        ${questions.length ? `
          <div class="reg-custom-section">
            <span class="reg-section-kicker">Event Questions</span>
            ${questions.map(renderCustomField).join('')}
          </div>` : ''}

        <div class="reg-status-msg" id="reg-status-msg" role="alert" hidden></div>

        <div class="reg-submit-row">
          <button type="submit" class="btn" id="reg-submit-btn">Complete Registration →</button>
          ${extRsvp ? `<a class="btn o" href="${esc(extRsvp)}" target="_blank" rel="noopener noreferrer">Official GDG Portal ↗</a>` : ''}
        </div>
      </form>`;

    mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => {
      if (onEventChange) onEventChange(ev.target.value);
    });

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

      const origText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting registration…';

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

        // Refresh summary seat count if on the dedicated page
        const summaryWrap = document.querySelector('[data-reg-summary-slot]');
        if (summaryWrap) {
          summaryWrap.innerHTML = renderSummaryCard(event, regCounts[event.id]);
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
          submitBtn.textContent = origText;
        }
      }
    });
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

    const draw = async () => {
      if (!selected) {
        mount.innerHTML = '';
        await mountRegistrationWidget(mount, { client, event: null, events: [] });
        return;
      }

      document.title = `Register · ${selected.title} · GDG SRU`;
      const eyebrow = root.querySelector('.page-intro .eyebrow, .page-intro .cap');
      const heading = root.querySelector('.page-intro h1');
      const lead = root.querySelector('.page-intro .lead');
      if (eyebrow) eyebrow.textContent = `${String(selected.category || 'EVENT').toUpperCase()} · REGISTRATION`;
      if (heading) heading.innerHTML = `Reserve your <em>seat.</em>`;
      if (lead) lead.textContent = `Register for ${selected.title} and receive your instant QR check-in pass.`;

      mount.innerHTML = `
        <div class="reg-grid">
          <div class="reg-summary-col" data-reg-summary-slot>
            ${renderSummaryCard(selected, regCounts[selected.id] || 0)}
          </div>
          <div class="reg-form-col" data-reg-form-slot></div>
        </div>`;

      const formSlot = mount.querySelector('[data-reg-form-slot]');
      await mountRegistrationWidget(formSlot, {
        client,
        event: selected,
        events: sortedEvents,
        regCounts,
        showEventSelector: true,
        heading: 'Attendee Details',
        onEventChange: (newSlug) => {
          const next = sortedEvents.find((ev) => ev.slug === newSlug);
          if (!next) return;
          selected = next;
          try {
            const nextUrl = `/events/register/?slug=${encodeURIComponent(next.slug)}`;
            history.replaceState({}, '', nextUrl);
          } catch (_) {}
          draw();
        }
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
