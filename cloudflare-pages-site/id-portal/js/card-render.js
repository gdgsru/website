const PLACEHOLDER_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(`
  <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
    <rect width="100" height="100" fill="#E8EAED"/>
    <circle cx="50" cy="38" r="18" fill="#B0B4BA"/>
    <ellipse cx="50" cy="88" rx="32" ry="26" fill="#B0B4BA"/>
  </svg>`);

const TECH_DOMAINS = {
  web: { label: 'Web', icon: '<path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>' },
  android: { label: 'Android', icon: '<path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993.0001.5511-.4483.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993 0 .5511-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5902 8.2439 13.8533 7.8508 12 7.8508s-3.5902.3931-5.1368 1.0989L4.841 5.4467a.4161.4161 0 00-.5677-.1521.4157.4157 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396"/>' },
  cloud: { label: 'Cloud', icon: '<path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z"/>' },
  aiml: { label: 'AI/ML', icon: '<path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z"/>' },
  uiux: { label: 'UI/UX', icon: '<path d="M12 20h9M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>' },
  cybersec: { label: 'CyberSec', icon: '<path d="M12 2 4 5v6c0 5 3.5 9.5 8 11 4.5-1.5 8-6 8-11V5z"/>' },
  datasci: { label: 'Data Science', icon: '<path d="M4 20h16M7 20V10M12.5 20V4M18 20v-7"/>' },
  gamedev: { label: 'Game Dev', icon: '<path d="M7 12h2m-1-1v2M15 12h.01M18 10h.01M6 8h12a4 4 0 0 1 4 4l1 5a2.5 2.5 0 0 1-4.2 1.8L16 16H8l-2.8 2.8A2.5 2.5 0 0 1 1 17l1-5a4 4 0 0 1 4-4Z"/>' },
  opensource: { label: 'Open Source', icon: '<path d="M6 3v9M6 3a3 3 0 1 0 .01 0M18 9a3 3 0 1 0-.01 0M6 12a9 9 0 0 0 9 6h1M18 9v3"/>' },
  other: { label: 'Other', icon: '<path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.7 7-6.3-3.8L6 21l1.7-7L2.3 9.2l7.1-.6z"/>' },
};
const DOMAIN_COLORS = ['c-blue', 'c-green', 'c-yellow', 'c-red'];
const DEFAULT_DOMAINS = ['web', 'android', 'cloud', 'aiml'];

const FIXED_ORG_NAME = 'Google Developer Group';
const FIXED_FOOTER_TAGLINE = 'CONNECT • LEARN • GROW';

const safeImgUrl = (v, fallback = '') => {
  const s = String(v || '').trim();
  if (!s) return fallback;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(s)) return s;
  if (/^blob:/i.test(s)) return s;
  if (s === PLACEHOLDER_AVATAR) return s;
  try {
    const u = new URL(s, location.origin);
    if (u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'))) return u.href;
  } catch (_) {}
  return fallback;
};
const clampNum = (v, d, lo, hi) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return d;
  return Math.max(lo, Math.min(hi, n));
};
const safeHex = (v) => /^#[0-9a-f]{3,8}$/i.test(String(v || '').trim()) ? String(v).trim() : null;

function frontMarkup(data) {
  const rawLogo = data.logo || data.orgLogo;
  const logoSrc = safeImgUrl(rawLogo, '');
  const hasLogo = !!logoSrc;
  const avatarSrc = safeImgUrl(data.avatar, PLACEHOLDER_AVATAR);
  const zoom = clampNum(data.avatarZoom, 100, 50, 300);
  const posX = clampNum(data.avatarPosX, 50, 0, 100);
  const posY = clampNum(data.avatarPosY, 32, 0, 100);
  const codeVar = (data.codeVar || 'core').trim() || 'core';
  const codeKey1 = (data.codeKey1 || 'node').trim() || 'node';
  const codeKey2 = (data.codeKey2 || 'term').trim() || 'term';
  return `
    <div class="brand-strip"></div>
    <div class="front-bg-grid"></div>
    <div class="tech-shape circle-top"></div>
    <svg class="tech-shape cross-bottom" width="10" height="10" viewBox="0 0 10 10">
      <path d="M4 0h2v10H4zM0 4h10v2H0z" fill="currentColor"/>
    </svg>
    <div class="front-content">
      <div data-el="header" class="org-header ${hasLogo ? '' : 'no-logo'}">
        ${hasLogo ? `<img class="org-logo" src="${escapeHTML(logoSrc)}" alt="Logo">` : ''}
        <div class="org-name">${FIXED_ORG_NAME}</div>
        <div class="org-subline"><span class="sub-blue">On Campus</span> • SR University</div>
      </div>
      <div class="profile-section">
        <div data-el="avatar" class="avatar-container">
          <div class="avatar" style="background-image:url('${escapeHTML(avatarSrc)}'); background-size:${zoom}%; background-position:${posX}% ${posY}%;"></div>
        </div>
        <div data-el="name" class="name">${escapeHTML(data.fullName)}</div>
        <div data-el="role" class="role">${escapeHTML(data.frontRole)}</div>
      </div>
      ${data.hideCode ? '' : `<div data-el="code" class="code-window">
        <div class="code-header">
          <div class="code-dot dot-r"></div><div class="code-dot dot-y"></div><div class="code-dot dot-g"></div>
        </div>
        <div class="code-body">
          <span class="syntax-keyword">const</span> ${escapeHTML(codeVar)} = {<br>
          &nbsp;&nbsp;<span class="syntax-property">${escapeHTML(codeKey1)}</span>: <span class="syntax-string">"${escapeHTML(data.node)}"</span>,<br>
          &nbsp;&nbsp;<span class="syntax-property">${escapeHTML(codeKey2)}</span>: <span class="syntax-string">"${escapeHTML(data.term)}"</span><br>
          };
        </div>
      </div>`}
      <div data-el="footer" class="front-footer"><div class="mission">${FIXED_FOOTER_TAGLINE}</div></div>
    </div>
  `;
}

function backMarkup(data) {
  const scanText = data.scanText !== undefined ? data.scanText : 'SCAN_TO_CONNECT';
  const returnTitle = data.returnTitle !== undefined ? data.returnTitle : 'If Found, Please Return To:';
  const badgeText = String(data.accessBadge || '').trim();
  const hasSocial = !data.hideSocial && (data.github || data.linkedin || data.discord);
  const socialRow = (svg, val) => val ? `<div class="social-item">${svg}<span>${escapeHTML(val)}</span></div>` : '';
  const ghSvg = '<svg viewBox="0 0 24 24"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/></svg>';
  const liSvg = '<svg viewBox="0 0 24 24"><path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/></svg>';
  const dcSvg = '<svg viewBox="0 0 24 24"><path d="M20.317 4.3698a19.7913 19.7913 0 00-4.8851-1.5152.0741.0741 0 00-.0785.0371c-.211.3753-.4447.8648-.6083 1.2495-1.8447-.2762-3.68-.2762-5.4868 0-.1636-.3933-.4058-.8742-.6177-1.2495a.077.077 0 00-.0785-.037 19.7363 19.7363 0 00-4.8852 1.515.0699.0699 0 00-.0321.0277C.5334 9.0458-.319 13.5799.0992 18.0578a.0824.0824 0 00.0312.0561c2.0528 1.5076 4.0413 2.4228 5.9929 3.0294a.0777.0777 0 00.0842-.0276c.4616-.6304.8731-1.2952 1.226-1.9942a.076.076 0 00-.0416-.1057c-.6528-.2476-1.2743-.5495-1.8722-.8923a.077.077 0 01-.0076-.1277c.1258-.0943.2517-.1923.3718-.2914a.0743.0743 0 01.0776-.0105c3.9278 1.7933 8.18 1.7933 12.0614 0a.0739.0739 0 01.0785.0095c.1202.099.246.1981.3728.2924a.077.077 0 01-.0066.1276 12.2986 12.2986 0 01-1.873.8914.0766.0766 0 00-.0407.1067c.3604.698.7719 1.3628 1.225 1.9932a.076.076 0 00.0842.0286c1.961-.6067 3.9495-1.5219 6.0023-3.0294a.077.077 0 00.0313-.0552c.5004-5.177-.8382-9.6739-3.5485-13.6604a.061.061 0 00-.0312-.0286zM8.02 15.3312c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9555-2.4189 2.157-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.9555 2.4189-2.1569 2.4189zm7.9748 0c-1.1825 0-2.1569-1.0857-2.1569-2.419 0-1.3332.9554-2.4189 2.1569-2.4189 1.2108 0 2.1757 1.0952 2.1568 2.419 0 1.3332-.946 2.4189-2.1568 2.4189z"/></svg>';
  return `
    <div class="back-bg-tech"></div>
    ${data.hideBarcode ? '' : '<div class="edge-barcode"></div>'}
    <div class="back-content">
      <div class="back-header">
        <div data-el="b-role" class="back-role">${escapeHTML(data.backTitle)}</div>
        <div data-el="b-dept" class="back-dept">${escapeHTML(data.department)}</div>
        ${(!data.hideBadge && badgeText) ? `<div data-el="b-badge" class="sudo-badge">[ ${escapeHTML(badgeText)} ]</div>` : ''}
      </div>

      ${data.hideQr ? '' : `<div data-el="b-qr" class="qr-scanner-box">
        <div class="qr-scanner-inner"></div>
        <div class="qr-bg"><div class="qr-code" data-qr></div></div>
      </div>
      ${scanText ? `<div data-el="b-scan" class="scan-text">${escapeHTML(scanText)}</div>` : ''}`}

      ${data.hideDomains ? '' : `<div data-el="b-domains" class="tech-domains">
        ${(data.domains && data.domains.length ? data.domains : DEFAULT_DOMAINS).slice(0, 4).map((id, i) => {
          const domain = TECH_DOMAINS[id] || TECH_DOMAINS.other;
          const label = id === 'other' && data.domainOther ? data.domainOther : domain.label;
          return `<div class="domain-pill ${DOMAIN_COLORS[i % 4]}"><svg class="domain-icon" viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;">${domain.icon}</svg>${escapeHTML(label)}</div>`;
        }).join('')}
      </div>`}

      ${hasSocial ? `<div data-el="b-social" class="social-list">
        ${socialRow(ghSvg, data.github)}
        ${socialRow(liSvg, data.linkedin)}
        ${socialRow(dcSvg, data.discord)}
      </div>` : ''}

      <div data-el="b-return" class="back-footer">
        ${(!data.hideReturn && (data.returnLine1 || data.returnLine2)) ? `${returnTitle ? `<div class="return-title">${escapeHTML(returnTitle)}</div>` : ''}<div class="return-address">${escapeHTML(data.returnLine1 || '')}${data.returnLine1 && data.returnLine2 ? '<br>' : ''}${escapeHTML(data.returnLine2 || '')}</div>` : ''}
      </div>
      <div class="brand-strip" style="position: absolute; bottom: 0; left: 0;"></div>
    </div>
  `;
}

function mountCard(frontEl, backEl, data) {
  const vars = ['--card-blue', '--card-red', '--card-yellow', '--card-green'];
  const colors = Array.isArray(data.customColors) && data.customColors.length === 4 ? data.customColors : null;
  [frontEl, backEl].forEach((el) => {
    if (!el) return;
    if (colors) vars.forEach((v, i) => { const hx = safeHex(colors[i]); if (hx) el.style.setProperty(v, hx); });
    else vars.forEach((v) => el.style.removeProperty(v));
  });
  frontEl.innerHTML = frontMarkup(data);
  backEl.innerHTML = backMarkup(data);
  const qrTarget = backEl.querySelector('[data-qr]');
  if (qrTarget) {
    qrTarget.innerHTML = '';
    new QRCode(qrTarget, {
      text: data.profileUrl || 'https://gdgsru.pages.dev',
      width: 300,
      height: 300,
      colorDark: '#000000',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.M,
    });
  }
  finishCard(frontEl, backEl, data);
}

// Manual positions: layout = { name: {dx, dy, s}, ... } in card CSS pixels; s is a size multiplier.
function applyLayout(root, layout) {
  root.querySelectorAll('[data-el]').forEach((el) => {
    const e = layout && layout[el.dataset.el];
    if (e && (e.dx || e.dy || (e.s && e.s !== 1))) {
      el.style.transform = `translate(${e.dx || 0}px, ${e.dy || 0}px) scale(${e.s || 1})`;
      el.style.transformOrigin = 'center';
      el.style.position = 'relative'; el.style.zIndex = '2';
    } else { el.style.transform = ''; el.style.position = ''; el.style.zIndex = ''; }
  });
}
// Long names/roles shrink to stay on one line instead of wrapping and crowding what is below them.
function fitOneLine(el, minScale) {
  if (!el) return;
  el.style.fontSize = ''; el.style.whiteSpace = '';
  const avail = el.clientWidth; if (!avail) return;
  const base = parseFloat(getComputedStyle(el).fontSize);
  el.style.whiteSpace = 'nowrap';
  const w = el.scrollWidth; if (w <= avail) return;
  const k = avail / w;
  if (k >= minScale) el.style.fontSize = (base * k * 0.99) + 'px';
  else { el.style.whiteSpace = ''; el.style.fontSize = (base * minScale) + 'px'; }   // too long even when small: allow two lines
}
function finishCard(frontEl, backEl, data) {
  const run = () => {
    if (data.nameFit !== false) { fitOneLine(frontEl.querySelector('.name'), 0.55); fitOneLine(frontEl.querySelector('.role'), 0.7); }
    else { ['.name', '.role'].forEach((s) => { const el = frontEl.querySelector(s); if (el) { el.style.fontSize = ''; el.style.whiteSpace = ''; } }); }
    applyLayout(frontEl, data.layout); applyLayout(backEl, data.layout);
  };
  run();
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(run);   // widths change once the font arrives
}
