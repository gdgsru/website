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
    download: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
    print: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    check: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'
  };

  const whenText = (value, timezone = 'Asia/Kolkata') => {
    if (!value) return 'Date to be announced';
    try {
      return new Intl.DateTimeFormat('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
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

  function wrapLines(ctx, text, maxWidth, maxLines = 2) {
    const words = String(text || '').split(/\s+/).filter(Boolean);
    const lines = [];
    let current = '';
    for (const w of words) {
      const next = current ? `${current} ${w}` : w;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        if (current) lines.push(current);
        current = w;
        if (lines.length === maxLines - 1) break;
      }
    }
    if (current && lines.length < maxLines) lines.push(current);
    return lines;
  }

  const dateParts = (value, timezone = 'Asia/Kolkata') => {
    if (!value) return { date: 'TBA', time: 'TBA' };
    try {
      const d = new Date(value);
      const date = new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: timezone }).format(d);
      const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(d) + ' IST';
      return { date, time };
    } catch {
      return { date: 'TBA', time: 'TBA' };
    }
  };

  async function downloadTicketPng({ code, title, dateLabel, timeLabel, venue, attendee, rollNo, email, modeName, category, speaker, qrSvg }) {
    const W = 1280, H = 520;
    const tx = 40, ty = 36, tw = 1200, th = 448;
    const seamX = tx + 836;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawTicketShape = (c) => {
      const r = 24;
      const nr = 18;
      c.beginPath();
      c.moveTo(tx + r, ty);
      c.lineTo(seamX - nr, ty);
      c.arc(seamX, ty, nr, Math.PI, 0, true);
      c.lineTo(tx + tw - r, ty);
      c.quadraticCurveTo(tx + tw, ty, tx + tw, ty + r);
      c.lineTo(tx + tw, ty + th - r);
      c.quadraticCurveTo(tx + tw, ty + th, tx + tw - r, ty + th);
      c.lineTo(seamX + nr, ty + th);
      c.arc(seamX, ty + th, nr, 0, Math.PI, true);
      c.lineTo(tx + r, ty + th);
      c.quadraticCurveTo(tx, ty + th, tx, ty + th - r);
      c.lineTo(tx, ty + r);
      c.quadraticCurveTo(tx, ty, tx + r, ty);
      c.closePath();
    };

    // Light backdrop
    ctx.fillStyle = '#eef2f9';
    ctx.fillRect(0, 0, W, H);

    // Shadow behind ticket silhouette
    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.18)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    drawTicketShape(ctx);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Clip to ticket silhouette (with true punched notches)
    ctx.save();
    drawTicketShape(ctx);
    ctx.clip();

    // Left main stub (dark obsidian)
    const grad = ctx.createLinearGradient(tx, ty, seamX, ty + th);
    grad.addColorStop(0, '#0c1220');
    grad.addColorStop(0.65, '#132145');
    grad.addColorStop(1, '#0d1424');
    ctx.fillStyle = grad;
    ctx.fillRect(tx, ty, seamX - tx, th);

    // Subtle grid lines on left stub
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let gx = tx + 28; gx < seamX; gx += 28) {
      ctx.beginPath(); ctx.moveTo(gx, ty); ctx.lineTo(gx, ty + th); ctx.stroke();
    }
    for (let gy = ty + 28; gy < ty + th; gy += 28) {
      ctx.beginPath(); ctx.moveTo(tx, gy); ctx.lineTo(seamX, gy); ctx.stroke();
    }

    // Left edge 4-color Google vertical strip
    const stripeColors = ['#4285f4', '#ea4335', '#fbbc04', '#34a853'];
    stripeColors.forEach((c, idx) => {
      ctx.fillStyle = c;
      ctx.fillRect(tx, ty + idx * (th / 4), 9, th / 4 + 1);
    });

    // Right tear-off stub paper
    ctx.fillStyle = '#fcfcfd';
    ctx.fillRect(seamX, ty, tx + tw - seamX, th);

    // Vertical perforated line
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.moveTo(seamX, ty + 26);
    ctx.lineTo(seamX, ty + th - 26);
    ctx.stroke();
    ctx.setLineDash([]);

    // GDG Chevron mark (vector lines)
    ctx.save();
    ctx.translate(tx + 42, ty + 40);
    ctx.lineCap = 'round';
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = '#ea4335'; ctx.beginPath(); ctx.moveTo(2, 13); ctx.lineTo(13, 5); ctx.stroke();
    ctx.strokeStyle = '#4285f4'; ctx.beginPath(); ctx.moveTo(2, 13); ctx.lineTo(13, 21); ctx.stroke();
    ctx.strokeStyle = '#fbbc04'; ctx.beginPath(); ctx.moveTo(25, 21); ctx.lineTo(36, 13); ctx.stroke();
    ctx.strokeStyle = '#34a853'; ctx.beginPath(); ctx.moveTo(25, 5); ctx.lineTo(36, 13); ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 17px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
    ctx.fillText('GDG on Campus · SR University', tx + 96, ty + 59);

    // Admit one stamp pill
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.5)';
    ctx.fillStyle = 'rgba(52, 168, 83, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(seamX - 160, ty + 36, 122, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#86efac';
    ctx.font = '600 14px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Admit one', seamX - 99, ty + 58);
    ctx.textAlign = 'left';

    // Category tag + Title
    ctx.fillStyle = '#93c5fd';
    ctx.font = '600 15px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
    ctx.fillText(String(category || 'Event pass'), tx + 42, ty + 114);

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 34px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
    const titleLines = wrapLines(ctx, title, seamX - tx - 86, 2);
    titleLines.forEach((line, i) => ctx.fillText(line, tx + 42, ty + 158 + i * 44));

    // Hairline divider
    const row1Y = ty + 242;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx + 42, row1Y); ctx.lineTo(seamX - 38, row1Y); ctx.stroke();

    const drawStubField = (lbl, val, x, y, maxW) => {
      ctx.fillStyle = 'rgba(203,213,225,0.76)';
      ctx.font = '500 13px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
      ctx.fillText(lbl, x, y);
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 19px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
      let out = String(val || '—');
      while (ctx.measureText(out).width > maxW && out.length > 4) out = out.slice(0, -2) + '…';
      ctx.fillText(out, x, y + 26);
    };

    drawStubField('Date', dateLabel, tx + 42, row1Y + 26, 210);
    drawStubField('Time', timeLabel, tx + 278, row1Y + 26, 200);
    drawStubField('Access', modeName, tx + 510, row1Y + 26, 250);

    const row2Y = row1Y + 78;
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.moveTo(tx + 42, row2Y); ctx.lineTo(seamX - 38, row2Y); ctx.stroke();

    drawStubField('Venue', venue, tx + 42, row2Y + 26, 420);
    drawStubField('Attendee', attendee, tx + 510, row2Y + 26, 250);

    const row3Y = row2Y + 78;
    ctx.fillStyle = 'rgba(203,213,225,0.82)';
    ctx.font = '500 14px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
    ctx.fillText(rollNo ? `Roll ${rollNo}  ·  ${email}` : email, tx + 42, row3Y + 12);
    if (speaker) {
      ctx.textAlign = 'right';
      ctx.fillText(String(speaker), seamX - 38, row3Y + 12);
      ctx.textAlign = 'left';
    }

    // Right Tear-Off Stub Content
    const stubCx = seamX + (tx + tw - seamX) / 2;
    ctx.fillStyle = '#64748b';
    ctx.font = '600 14px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Check-in stub', stubCx, ty + 54);

    // QR frame
    const qrSize = 200;
    const qrX = stubCx - qrSize / 2;
    const qrY = ty + 78;
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(qrX - 10, qrY - 10, qrSize + 20, qrSize + 20, 16);
    ctx.fill();
    ctx.stroke();

    if (qrSvg) {
      const svgBlob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
      const svgUrl = URL.createObjectURL(svgBlob);
      try {
        await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => {
            ctx.drawImage(img, qrX, qrY, qrSize, qrSize);
            resolve();
          };
          img.onerror = resolve;
          img.src = svgUrl;
        });
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    }

    // Serial code pill
    ctx.fillStyle = '#e8f0fe';
    ctx.beginPath();
    ctx.roundRect(stubCx - 108, ty + 308, 216, 36, 8);
    ctx.fill();
    ctx.fillStyle = '#1a73e8';
    ctx.font = '600 16.5px "Google Sans Code", ui-monospace, monospace';
    ctx.fillText(code, stubCx, ty + 332);

    // Decorative barcode
    const bcPattern = [2, 1, 3, 2, 1, 4, 2, 1, 2, 3, 1, 2, 4, 1, 2, 2, 1, 3, 1, 2, 2, 4, 1, 2, 1, 3, 2, 1];
    let bx = stubCx - 100;
    ctx.fillStyle = '#1e293b';
    bcPattern.forEach((w, i) => {
      if (i % 2 === 0) ctx.fillRect(bx, ty + 366, w * 3.1, 34);
      bx += w * 3.1;
    });

    ctx.fillStyle = '#64748b';
    ctx.font = '500 12.5px "Google Sans Flex", "Google Sans", system-ui, sans-serif';
    ctx.fillText('Scan at entry desk', stubCx, ty + 422);
    ctx.textAlign = 'left';

    ctx.restore();

    canvas.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = `GDG-SRU-Ticket-${code}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  }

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
    const pct = cap ? Math.min(100, Math.max(taken > 0 ? 4 : 0, Math.round((taken / cap) * 100))) : 0;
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
          <div class="reg-poster-grid" aria-hidden="true"></div>
          <div class="reg-poster-rings" aria-hidden="true"><i></i><i></i></div>
          <div class="reg-poster-top">
            <div class="reg-badges">
              <span class="reg-pill reg-pill-glass">${esc(event.category || 'Workshop')}</span>
              <span class="reg-pill reg-pill-glass">${esc(modeName)}</span>
            </div>
            <div class="reg-date-stamp" aria-hidden="true"><span>${esc(badge.month)}</span><strong>${esc(badge.day)}</strong></div>
          </div>
          <div class="reg-poster-title-wrap">
            <span class="reg-poster-org">GDG ON CAMPUS · SR UNIVERSITY</span>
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
              <div><small>Date &amp; Time</small><b>${esc(dateStr)}</b></div>
            </li>
            <li>
              <span class="reg-spec-icon">${ICONS.pin}</span>
              <div><small>Venue</small><b>${esc(venueText)}</b></div>
            </li>
            ${speakerName ? `
            <li>
              <span class="reg-spec-icon">${ICONS.mic}</span>
              <div><small>Host / Speaker</small><b>${esc(speakerName)}</b></div>
            </li>` : ''}
          </ul>
          ${cap ? `
            <div class="reg-seat-card" aria-label="${left} of ${cap} seats open">
              <div class="reg-seat-head">
                <span>Seat Availability</span>
                <strong>${left === 0 ? 'Capacity Full' : `${left} of ${cap} left`}</strong>
              </div>
              <div class="reg-seat-track"><div class="reg-seat-fill" style="width:${pct}%"></div></div>
            </div>` : (taken > 0 ? `<div class="reg-seat-card"><div class="reg-seat-head"><span>Registered Attendees</span><strong>${taken} confirmed</strong></div></div>` : '')}
          <ul class="reg-perks-list" aria-label="Included with registration">
            <li>${ICONS.check}<span>Instant digital QR check-in pass</span></li>
            <li>${ICONS.check}<span>Eligible for verified certificate</span></li>
          </ul>
          ${event.slug || extRsvp ? `
          <div class="reg-summary-links">
            ${event.slug ? `<a class="reg-btn reg-btn-ghost" href="/event.html?slug=${encodeURIComponent(event.slug)}">View Full Event Page →</a>` : ''}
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
    const modeName = event?.event_mode === 'virtual' ? 'Online' : (event?.event_mode === 'hybrid' ? 'Hybrid' : 'In-Person');
    const speaker = event?.speakers || event?.speaker || '';
    const category = event?.category || 'Event Pass';
    const { date: dateLabel, time: timeLabel } = dateParts(startAt, tz);
    const joinLink = safeUrl(event?.join_link || event?.online_url || passData?.event?.join_link);
    const calUrl = makeCalUrl(event || passData?.event);
    const code = passData.ticket_code || 'GDGREG-PASS';
    const qrHtml = window.GDGQR?.svg
      ? window.GDGQR.svg(code, { dark: '#111827', light: '#ffffff', border: 2 })
      : '';
    const gdgMark = '<svg viewBox="185 345 710 390" width="32" height="18" aria-hidden="true"><line x1="279" y1="540" x2="432" y2="430" stroke="#ea4335" stroke-width="128" stroke-linecap="round"/><line x1="279" y1="540" x2="432" y2="650" stroke="#4285f4" stroke-width="128" stroke-linecap="round"/><line x1="648" y1="650" x2="801" y2="540" stroke="#fbbc04" stroke-width="128" stroke-linecap="round"/><line x1="648" y1="430" x2="801" y2="540" stroke="#34a853" stroke-width="128" stroke-linecap="round"/></svg>';

    container.innerHTML = `
      <div class="reg-pass-wrap-outer">
        <div class="reg-ticket-shadow">
          <article class="reg-boarding-pass" role="region" aria-label="Event Entry Ticket">
            <div class="reg-bp-main">
              <div class="reg-bp-stripe" aria-hidden="true"></div>
              <div class="reg-bp-grid-bg" aria-hidden="true"></div>
              <div class="reg-bp-content">
                <div class="reg-bp-topbar">
                  <div class="reg-bp-brand">${gdgMark}<span>GDG on Campus · SR University</span></div>
                  <span class="reg-bp-admit">${passData.already_registered ? 'Pass active' : 'Admit one'}</span>
                </div>

                <div class="reg-bp-headline">
                  <span class="reg-bp-cat">${esc(category)}</span>
                  <h3>${esc(title)}</h3>
                </div>

                <div class="reg-bp-row reg-bp-row-3">
                  <div><small>Date</small><strong>${esc(dateLabel)}</strong></div>
                  <div><small>Time</small><strong>${esc(timeLabel)}</strong></div>
                  <div><small>Access</small><strong>${esc(modeName)}</strong></div>
                </div>

                <div class="reg-bp-row reg-bp-row-2">
                  <div><small>Venue</small><strong>${esc(venue)}</strong></div>
                  <div><small>Attendee</small><strong>${esc(passData.attendee_name)}${passData.roll_no ? ` <span class="reg-bp-roll">${esc(passData.roll_no)}</span>` : ''}</strong></div>
                </div>

                <div class="reg-bp-foot">
                  <span class="reg-bp-email">${esc(passData.attendee_email)}</span>
                  ${speaker ? `<span class="reg-bp-host">${esc(speaker)}</span>` : ''}
                </div>
              </div>
            </div>

            <div class="reg-bp-perf" aria-hidden="true"></div>

            <aside class="reg-bp-stub">
              <span class="reg-bp-stub-label">Check-in stub</span>
              ${qrHtml ? `<div class="reg-bp-qr" title="Scan at check-in desk">${qrHtml}</div>` : ''}
              <strong class="reg-bp-code">${esc(code)}</strong>
              <div class="reg-bp-barcode" aria-hidden="true"></div>
              <span class="reg-bp-scan">Scan at entry desk</span>
            </aside>
          </article>
        </div>

        <div class="reg-pass-toolbar">
          <div class="reg-pass-toolbar-main">
            <button type="button" class="reg-btn reg-btn-primary" data-reg-download>${ICONS.download} <span>Download PNG Ticket</span></button>
            <button type="button" class="reg-btn reg-btn-outline" data-reg-copy>${ICONS.copy} <span>Copy Code</span></button>
            ${calUrl ? `<a class="reg-btn reg-btn-outline" href="${esc(calUrl)}" target="_blank" rel="noopener noreferrer">+ Calendar</a>` : ''}
            <button type="button" class="reg-btn reg-btn-outline" data-reg-print>${ICONS.print} <span>Print</span></button>
            ${joinLink ? `<a class="reg-btn reg-btn-outline" href="${esc(joinLink)}" target="_blank" rel="noopener noreferrer">Join Online ↗</a>` : ''}
          </div>
          <button type="button" class="reg-btn reg-btn-link" data-reg-another>Register another person</button>
        </div>
        <div class="sux-offline-row" role="status">
          <span class="sux-offline-pill">✓ Offline ready — saved on this device</span>
          <span>Using a shared lab PC? Remove this pass when done.</span>
          <button type="button" class="sux-clear-pass" data-reg-clear-device>Clear from this device</button>
        </div>
      </div>`;

    container.querySelector('[data-reg-download]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const span = btn.querySelector('span');
      btn.disabled = true;
      if (span) span.textContent = 'Generating…';
      try {
        await downloadTicketPng({
          code,
          title,
          dateLabel,
          timeLabel,
          venue,
          attendee: passData.attendee_name,
          rollNo: passData.roll_no,
          email: passData.attendee_email,
          modeName,
          category,
          speaker,
          qrSvg: qrHtml
        });
        if (span) span.textContent = 'Ticket Saved!';
      } finally {
        btn.disabled = false;
        setTimeout(() => { if (span) span.textContent = 'Download PNG Ticket'; }, 2200);
      }
    });

    container.querySelector('[data-reg-copy]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const span = btn.querySelector('span');
      try {
        await navigator.clipboard.writeText(code);
        if (span) span.textContent = 'Copied!';
        setTimeout(() => { if (span) span.textContent = 'Copy Code'; }, 2000);
      } catch (_) {}
    });

    container.querySelector('[data-reg-print]')?.addEventListener('click', () => window.print());
    container.querySelector('[data-reg-another]')?.addEventListener('click', () => {
      clearPass(event.id);
      if (onRegisterAnother) onRegisterAnother();
    });
    container.querySelector('[data-reg-clear-device]')?.addEventListener('click', () => {
      if (!confirm('Remove your saved boarding pass from this device? Your registration stays confirmed on our server (bring your ticket code or student ID to check in).')) return;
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
          <p class="reg-muted">This session has reached its maximum seat capacity. Join the waitlist below and organizers will reach out if a seat opens up.</p>
          <form class="reg-waitlist-box" id="gdg-waitlist-form" novalidate>
            <h4>Join the Waitlist</h4>
            <div class="reg-fields-2col">
              <div class="reg-field">
                <label for="wl-name">Full Name <span class="reg-req" aria-hidden="true">*</span></label>
                <input id="wl-name" name="wl_name" type="text" required minlength="2" maxlength="120" autocomplete="name" placeholder="e.g. Asha Rao">
              </div>
              <div class="reg-field">
                <label for="wl-roll">Roll Number <span class="reg-opt">(optional)</span></label>
                <input id="wl-roll" name="wl_roll" type="text" maxlength="40" placeholder="e.g. 26BCE1001">
              </div>
            </div>
            <div class="reg-field">
              <label for="wl-email">Email Address <span class="reg-req" aria-hidden="true">*</span></label>
              <input id="wl-email" name="wl_email" type="email" required maxlength="160" autocomplete="email" placeholder="e.g. asha@sru.edu.in">
            </div>
            <div class="reg-status-msg" id="wl-status-msg" role="status" hidden></div>
            <div class="reg-submit-row">
              <button type="submit" class="reg-btn reg-btn-primary" id="wl-submit-btn">Join Waitlist →</button>
              <a class="reg-btn reg-btn-outline" href="https://discord.gg/htSJMNcdZs" target="_blank" rel="noopener noreferrer">Discord Updates ↗</a>
              ${extRsvp ? `<a class="reg-btn reg-btn-outline" href="${esc(extRsvp)}" target="_blank" rel="noopener noreferrer">Official GDG Portal ↗</a>` : ''}
            </div>
            <p class="sux-privacy-note">Used only to notify you if a seat opens for this session. Read our <a href="/privacy/">Privacy Notice</a>.</p>
          </form>
        </div>`;
      mountEl.querySelector('#reg-event-select')?.addEventListener('change', (ev) => onEventChange?.(ev.target.value));
      const wlForm = mountEl.querySelector('#gdg-waitlist-form');
      const wlMsg = mountEl.querySelector('#wl-status-msg');
      const wlBtn = mountEl.querySelector('#wl-submit-btn');
      wlForm?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!wlMsg || !wlBtn) return;
        wlMsg.hidden = true;
        wlMsg.style.color = '';
        const name = String(wlForm.elements.wl_name?.value || '').trim();
        const email = String(wlForm.elements.wl_email?.value || '').trim().toLowerCase();
        const roll = String(wlForm.elements.wl_roll?.value || '').trim().toUpperCase();
        if (name.length < 2) { wlMsg.hidden = false; wlMsg.textContent = 'Please enter your full name.'; return; }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { wlMsg.hidden = false; wlMsg.textContent = 'Please enter a valid email address.'; return; }
        if (!client) { wlMsg.hidden = false; wlMsg.textContent = 'Waitlist service is offline right now.'; return; }
        wlBtn.disabled = true;
        wlBtn.textContent = 'Joining waitlist…';
        try {
          const { data, error } = await client.rpc('join_event_waitlist', {
            p_event_id: event.id,
            p_name: name,
            p_email: email,
            p_roll_no: roll || null
          });
          if (error) {
            wlMsg.hidden = false;
            wlMsg.textContent = /join_event_waitlist|does not exist|schema cache|42883/i.test(String(error.message || ''))
              ? 'Waitlist is being activated by organizers. Please watch our Discord for seat openings.'
              : String(error.message || 'Could not join waitlist right now.');
          } else if (data?.ok) {
            wlMsg.hidden = false;
            wlMsg.style.color = 'var(--sux-green, #137333)';
            wlMsg.textContent = data.message || 'Added to the waitlist!';
            wlForm.reset();
          } else {
            wlMsg.hidden = false;
            wlMsg.textContent = data?.message || 'Could not join waitlist right now.';
          }
        } catch (err) {
          wlMsg.hidden = false;
          wlMsg.textContent = 'Network error. Please try again.';
        } finally {
          wlBtn.disabled = false;
          wlBtn.textContent = 'Join Waitlist →';
        }
      });
      return;
    }

    mountEl.innerHTML = `
      <form class="reg-form-card" id="gdg-event-reg-form" novalidate>
        ${eventSelectorHtml}
        <div class="reg-form-head">
          <div class="reg-form-head-copy">
            <h3>${esc(heading)}</h3>
            <p class="reg-muted">Takes under 20 seconds · Instant QR entry pass</p>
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
          <span class="reg-field-hint">Used for your QR check-in pass and post-event certificate lookup.</span>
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
        <p class="sux-privacy-note">Used only for event check-in &amp; certificate issuance. Your email is never shared publicly. <a href="/privacy/">Privacy Notice</a></p>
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

        // Defense-in-depth: never display or store a pass returned for an already-registered email
        if (!data || data.ok === false || data.already_registered === true || !data.ticket_code) {
          const isDup = data?.code === 'ALREADY_REGISTERED' || data?.already_registered === true;
          if (isDup) {
            const saved = loadSavedPass(event.id);
            const sameDevice = saved && saved.ticket_code && String(saved.attendee_email || '').trim().toLowerCase() === email.toLowerCase();
            if (sameDevice) {
              const msg = 'Your QR pass is already saved on this device.';
              showErr(msg);
              const btn = document.createElement('button');
              btn.type = 'button';
              btn.className = 'reg-btn reg-btn-secondary';
              btn.style.marginTop = '10px';
              btn.textContent = 'View my saved pass →';
              btn.onclick = async () => {
                if (onPassReady) { await onPassReady(saved); return; }
                await renderConfirmationPass(mountEl, saved, event, () => mountRegistrationWidget(mountEl, opts));
              };
              msgEl.appendChild(document.createElement('br'));
              msgEl.appendChild(btn);
              return;
            }
            return showErr(data?.message || 'This email is already registered for this event. Open this page on the device you registered with to view your saved QR pass, or check in at the event desk with your student ID.');
          }
          return showErr(data?.message || 'Registration could not be completed. Please check your details.');
        }

        regCounts[event.id] = (regCounts[event.id] || 0) + 1;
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

  function renderTopRightSwitcher(events, selected, now, regCounts = {}) {
    if (!events || events.length <= 1) return '';
    const isPastEv = (ev) => {
      const endTs = ev.end_at ? new Date(ev.end_at).getTime() : (ev.start_at ? new Date(ev.start_at).getTime() : NaN);
      return !isNaN(endTs) && endTs < now;
    };
    const openEvs = events.filter((ev) => !isPastEv(ev) && ev.registration_enabled !== false);
    const pastEvs = events.filter((ev) => isPastEv(ev) || ev.registration_enabled === false);
    const selPast = isPastEv(selected);

    const renderOpt = (ev, past) => {
      const active = ev.id === selected.id;
      const b = dateBadgeParts(ev.start_at, ev.timezone || 'Asia/Kolkata');
      const cap = Number(ev.max_capacity) > 0 ? Number(ev.max_capacity) : null;
      const taken = Math.max(0, Number(regCounts[ev.id] || 0));
      const meta = past
        ? 'Completed session'
        : (cap != null ? `${Math.max(0, cap - taken)} of ${cap} seats left` : (ev.event_mode === 'virtual' ? 'Online · Open' : 'Open for registration'));
      return `
        <button type="button" class="reg-picker-opt${active ? ' is-active' : ''}${past ? ' is-past' : ''}" role="option" aria-selected="${active}" data-reg-pick="${esc(ev.slug)}">
          <span class="reg-picker-date"><span>${esc(b.month)}</span><strong>${esc(b.day)}</strong></span>
          <span class="reg-picker-info">
            <span class="reg-picker-title">${esc(ev.title)}</span>
            <span class="reg-picker-meta">${esc(meta)}</span>
          </span>
          <span class="reg-picker-check" aria-hidden="true">${active ? ICONS.check : ''}</span>
        </button>`;
    };

    const chev = '<svg class="reg-picker-chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>';

    return `
      <div class="reg-picker" data-reg-picker>
        <button type="button" class="reg-picker-btn" id="reg-top-event-select" aria-haspopup="listbox" aria-expanded="false" aria-controls="reg-picker-menu">
          <span class="reg-picker-dot${selPast ? ' is-past' : ''}" aria-hidden="true"></span>
          <span class="reg-picker-btn-lbl">${esc(selected.title)}</span>
          ${chev}
        </button>
        <div class="reg-picker-menu" id="reg-picker-menu" role="listbox" aria-label="Choose an event" hidden>
          ${openEvs.length ? `<div class="reg-picker-group">Open for registration</div>${openEvs.map((ev) => renderOpt(ev, false)).join('')}` : ''}
          ${pastEvs.length ? `<div class="reg-picker-group${openEvs.length ? ' has-sep' : ''}">Past sessions</div>${pastEvs.map((ev) => renderOpt(ev, true)).join('')}` : ''}
        </div>
      </div>`;
  }

  function renderUpcomingPills(events, selected, now) {
    const openUpcoming = events.filter((ev) => {
      const endTs = ev.end_at ? new Date(ev.end_at).getTime() : (ev.start_at ? new Date(ev.start_at).getTime() : NaN);
      return (isNaN(endTs) || endTs >= now) && ev.registration_enabled !== false;
    });
    if (openUpcoming.length < 2) return '';
    return `
      <div class="reg-switcher-bar" role="region" aria-label="Upcoming events">
        <div class="reg-switcher-pills">
          ${openUpcoming.slice(0, 4).map((ev) => {
            const b = dateBadgeParts(ev.start_at, ev.timezone || 'Asia/Kolkata');
            const active = ev.id === selected.id;
            return `<button type="button" class="reg-switch-pill${active ? ' is-active' : ''}" data-reg-switch="${esc(ev.slug)}" aria-pressed="${active}">
              <span class="reg-switch-date">${esc(b.month)} ${esc(b.day)}</span>
              <span class="reg-switch-name">${esc(ev.title)}</span>
            </button>`;
          }).join('')}
        </div>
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
      const switchSlot = root.querySelector('[data-reg-header-switch]');
      if (eyebrow) eyebrow.textContent = `${ev.category || 'Event'} · ${passMode ? 'Digital pass' : 'Registration'}`;
      if (heading) heading.innerHTML = passMode ? `You&#39;re <em>in.</em>` : `Reserve your <em>seat.</em>`;
      if (lead) {
        lead.textContent = passMode
          ? `Save your PNG pass or scan this QR code at the event check-in desk.`
          : `Fill in your details below to lock your spot and receive an instant QR check-in pass.`;
      }
      if (switchSlot) {
        switchSlot.innerHTML = renderTopRightSwitcher(sortedEvents, ev, now, regCounts);
        const picker = switchSlot.querySelector('[data-reg-picker]');
        const trigger = picker?.querySelector('.reg-picker-btn');
        const menu = picker?.querySelector('.reg-picker-menu');
        if (picker && trigger && menu) {
          const closeMenu = () => {
            menu.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            picker.classList.remove('is-open');
          };
          const openMenu = () => {
            menu.hidden = false;
            trigger.setAttribute('aria-expanded', 'true');
            picker.classList.add('is-open');
          };
          trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            if (menu.hidden) openMenu(); else closeMenu();
          });
          menu.querySelectorAll('[data-reg-pick]').forEach((opt) => {
            opt.addEventListener('click', () => {
              closeMenu();
              selectSlug(opt.getAttribute('data-reg-pick'));
            });
          });
          if (window.__gdgRegPickerCleanup) window.__gdgRegPickerCleanup();
          const onDocClick = (e) => { if (!picker.contains(e.target)) closeMenu(); };
          const onKey = (e) => { if (e.key === 'Escape') { closeMenu(); trigger.focus(); } };
          document.addEventListener('click', onDocClick);
          document.addEventListener('keydown', onKey);
          window.__gdgRegPickerCleanup = () => {
            document.removeEventListener('click', onDocClick);
            document.removeEventListener('keydown', onKey);
          };
        }
      }
    };

    const bindPills = () => {
      mount.querySelectorAll('[data-reg-switch]').forEach((btn) => {
        btn.addEventListener('click', () => selectSlug(btn.getAttribute('data-reg-switch')));
      });
    };

    const showCenteredPass = async (passData, shouldScroll = false) => {
      setHeaderCopy(selected, true);
      const pillsHtml = renderUpcomingPills(sortedEvents, selected, now);
      mount.innerHTML = `${pillsHtml}<div class="reg-pass-stage" data-pass-stage></div>`;
      bindPills();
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
      const pillsHtml = renderUpcomingPills(sortedEvents, selected, now);
      mount.innerHTML = `
        ${pillsHtml}
        <div class="reg-grid">
          <div class="reg-summary-col" data-reg-summary-slot>
            ${renderSummaryCard(selected, regCounts[selected.id] || 0)}
          </div>
          <div class="reg-form-col" data-reg-form-slot></div>
        </div>`;
      bindPills();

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
    if (window.scrollY > 0 && window.scrollY < 120) {
      try { window.scrollTo(0, 0); } catch (_) {}
    }
  }

  window.GDGEventRegister = {
    mountRegistrationWidget,
    renderDedicatedRegistrationPage,
    renderSummaryCard,
    normalizeQuestions
  };
})();
