// Builds an email signature as table-based HTML with inline styles, which is what
// Gmail, Outlook and Apple Mail expect. Only user-supplied URLs with http(s)/mailto
// schemes are kept; everything is HTML-escaped.
(function () {
  const GDG = (window.GDG = window.GDG || {});
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const ROLES = {
    organizer: 'GDG on Campus Organizer',
    member: 'GDG on Campus Member',
    speaker: 'GDG on Campus Speaker',
  };
  const ACCENTS = {
    multi: ['#4285f4', '#ea4335', '#f9ab00', '#34a853'],
    blue: ['#4285f4', '#4285f4', '#4285f4', '#4285f4'],
    green: ['#34a853', '#34a853', '#34a853', '#34a853'],
    yellow: ['#f9ab00', '#f9ab00', '#f9ab00', '#f9ab00'],
    red: ['#ea4335', '#ea4335', '#ea4335', '#ea4335'],
  };

  function safeUrl(u) {
    const s = String(u || '').trim();
    if (!s) return '';
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : 'https://' + s;
    try {
      const url = new URL(withScheme);
      return /^https?:$/.test(url.protocol) ? url.href : '';
    } catch (e) { return ''; }
  }
  const shortUrl = (u) => u.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  const validEmail = (e) => /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(String(e || '').trim());

  function titleFor(d) {
    if (d.role === 'custom') {
      const c = String(d.customRole || '').trim();
      return c ? `${c}, GDG on Campus` : 'GDG on Campus';
    }
    return ROLES[d.role] || ROLES.organizer;
  }
  function groupFor(d) {
    const campus = String(d.campus || '').trim();
    return campus ? `Google Developer Group on Campus ${campus}` : '';
  }

  // -> { html, text, warnings[] }
  function build(d) {
    const warnings = [];
    const name = String(d.name || '').trim() || 'Your Name';
    const title = titleFor(d);
    const group = groupFor(d);
    const colors = ACCENTS[d.accent] || ACCENTS.multi;
    const email = validEmail(d.email) ? String(d.email).trim() : '';
    if (d.email && !email) warnings.push('That email address does not look valid, so it was left out.');
    const site = safeUrl(d.website);
    if (d.website && !site) warnings.push('The website link must be a web address, so it was left out.');
    const li = safeUrl(d.linkedin);
    if (d.linkedin && !li) warnings.push('The LinkedIn link must be a web address, so it was left out.');
    const logo = safeUrl(d.logoUrl);
    if (d.logoUrl && !logo) warnings.push('The logo image must be a web address, so it was left out.');
    const phone = String(d.phone || '').trim();

    const font = "font-family:'Google Sans',Arial,Helvetica,sans-serif;";
    const line = (inner, extra) => `<tr><td style="${font}${extra || ''}">${inner}</td></tr>`;
    const link = (href, label) => `<a href="${esc(href)}" style="color:#1e1e1e;text-decoration:underline;">${esc(label)}</a>`;

    const bar = `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;"><tr>${colors
      .map((c) => `<td width="30" height="4" bgcolor="${c}" style="background-color:${c};width:30px;height:4px;font-size:0;line-height:0;">&nbsp;</td>`).join('')}</tr></table>`;

    const rows = [];
    rows.push(`<tr><td style="padding:0 0 10px 0;">${bar}</td></tr>`);
    rows.push(line(esc(name), 'font-size:18px;line-height:22px;font-weight:bold;color:#1e1e1e;'));
    rows.push(line(esc(title), 'font-size:14px;line-height:20px;color:#1e1e1e;'));
    if (group) rows.push(line(esc(group), 'font-size:13px;line-height:19px;color:#4a4a4a;'));

    const contact = [];
    if (email) contact.push(link('mailto:' + email, email));
    if (phone) contact.push(esc(phone));
    if (site) contact.push(link(site, shortUrl(site)));
    if (li) contact.push(link(li, shortUrl(li)));
    if (contact.length) rows.push(line(contact.join('&nbsp;&nbsp;|&nbsp;&nbsp;'), 'padding-top:8px;font-size:13px;line-height:19px;color:#1e1e1e;'));
    rows.push(line('#GDGOnCampus', 'padding-top:8px;font-size:12px;line-height:16px;color:#4a4a4a;'));

    const textLines = [name, title];
    if (group) textLines.push(group);
    const contactText = [email, phone, site && shortUrl(site), li && shortUrl(li)].filter(Boolean);
    if (contactText.length) textLines.push(contactText.join(' | '));
    textLines.push('#GDGOnCampus');

    const logoW = Math.max(40, Math.min(180, Number(d.logoSize) || 96));
    const logoGap = Math.max(8, Math.min(40, Number(d.logoGap) || 16));
    const logoValign = ['top', 'middle', 'bottom'].includes(d.logoAlign) ? d.logoAlign : 'top';
    const textTable = `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;">${rows.join('')}</table>`;
    const html = logo
      ? `<table cellpadding="0" cellspacing="0" border="0" role="presentation" style="border-collapse:collapse;"><tr><td valign="${logoValign}" style="vertical-align:${logoValign};padding:0 ${logoGap}px 0 0;"><img src="${esc(logo)}" alt="GDG on Campus" width="${logoW}" style="display:block;width:${logoW}px;height:auto;border:0;"></td><td valign="top">${textTable}</td></tr></table>`
      : textTable;
    return { html, text: textLines.join('\n'), warnings };
  }

  GDG.signature = { build, ROLES, ACCENTS };
})();
