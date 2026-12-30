// ============================================================
// GDG asset editor. Any library asset, template or uploaded image becomes the base of a design;
// on top you add text, shapes, cover patches and other images, then export PNG / JPG / WebP.
// Everything runs in the browser. Designs autosave to IndexedDB on this device ("My designs").
// ============================================================
(function () {
  'use strict';
  const { $, $$, esc } = GDG;

  const FONTS = { 'Google Sans': [400, 500, 600, 700], 'Roboto Mono': [400, 700] };
  const PRESETS = [['Square post', 1080, 1080], ['Portrait post', 1080, 1350], ['Landscape 16:9', 1920, 1080], ['X / Twitter banner', 1500, 500],
    ['LinkedIn banner', 1584, 396], ['YouTube banner', 2560, 1440], ['Letter page (150 dpi)', 1275, 1650], ['Badge 3.5 x 5.5 in (300 dpi)', 1050, 1650]];
  const ICONS = {
    cursor: '<path d="M5 3l14 8-6 2-2 6z"/>', replace: '<path d="M4 7h12M12 3l4 4-4 4"/><path d="M20 17H8M12 13l-4 4 4 4"/>',
    text: '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>', rect: '<rect x="4" y="5" width="16" height="14" rx="2"/>', ellipse: '<ellipse cx="12" cy="12" rx="9" ry="7"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>', redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.5 6.5A16.6 16.6 0 0 0 2 12s4 7 10 7a9.6 9.6 0 0 0 4.2-1"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
  };
  const svgIcon = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  $$('[data-ico]').forEach((el) => { el.innerHTML = svgIcon(el.dataset.ico); });

  const uid = () => Math.random().toString(36).slice(2, 9);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isHex = (s) => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
  const hex2 = (n) => n.toString(16).padStart(2, '0');
  const rgbHex = (r, g, b) => '#' + hex2(r) + hex2(g) + hex2(b);
  const slug = (s) => String(s || 'design').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
  const supaOrigin = (() => {
    try { return window.SUPABASE_URL ? new URL(window.SUPABASE_URL).origin : ''; } catch (_) { return ''; }
  })();
  const safeSrc = (s) => {
    if (typeof s !== 'string' || !s) return false;
    if (/^data:image\/(png|jpeg|webp|gif|svg\+xml)(;charset=utf-8)?[,;]/i.test(s)) return true;
    if (s.startsWith('blob:')) return true;
    if (s.startsWith('/') && !s.startsWith('//')) return true;
    if (supaOrigin && s.startsWith(supaOrigin + '/storage/v1/')) return true;
    return false;
  };
  const safeStoragePath = (p) => typeof p === 'string' && /^(assets\/brand|media)\/[a-zA-Z0-9._\-\/]+$/.test(p) && !p.includes('..');
  const fontsReady = Promise.all(Object.entries(FONTS).flatMap(([f, ws]) => ws.map((w) => document.fonts.load(`${w} 20px "${f}"`)))).catch(() => {});

  // ---------- state ----------
  const S = { id: uid(), name: 'Untitled design', w: 1080, h: 1080, bg: '#ffffff', base: null, baseImg: null, layers: [], sel: null, tool: 'select', zoom: 1, fit: true, ready: false, dirty: false };
  let drag = null, picking = null, hover = null;
  const cv = $('#cv'), ctx = cv.getContext('2d');
  const loaded = new Map(), pending = new Map();

  function loadImg(src) {
    if (!src) return Promise.reject(new Error('Missing image source'));
    if (loaded.has(src)) return Promise.resolve(loaded.get(src));
    if (!pending.has(src)) {
      pending.set(src, (async () => {
        const tryElement = (u, useCors) => new Promise((res, rej) => {
          const i = new Image();
          if (useCors) i.crossOrigin = 'anonymous';
          i.onload = () => res(i);
          i.onerror = () => rej(new Error('Image load failed'));
          i.src = u;
        });
        let img;
        if (/^https?:\/\//i.test(src)) {
          try {
            img = await tryElement(src, true);
          } catch (_) {
            // Fallback: fetch as Blob -> same-origin object URL so canvas never taints
            const resp = await fetch(src);
            if (!resp.ok) throw new Error('Could not fetch image (' + resp.status + ')');
            const objUrl = URL.createObjectURL(await resp.blob());
            img = await tryElement(objUrl, false);
          }
        } else {
          img = await tryElement(src, false);
        }
        loaded.set(src, img);
        pending.delete(src);
        return img;
      })().catch((err) => {
        pending.delete(src);
        throw err;
      }));
    }
    return pending.get(src);
  }
  async function refreshSignedSources(design) {
    if (!window.GDGBrandPortal) return design;
    const paths = [];
    if (design.base && safeStoragePath(design.base.storagePath)) paths.push(design.base.storagePath);
    (design.layers || []).forEach((l) => { if (l.type === 'image' && safeStoragePath(l.storagePath)) paths.push(l.storagePath); });
    if (!paths.length) return design;
    try {
      const map = await window.GDGBrandPortal.signMany(paths);
      if (design.base && map[design.base.storagePath]) design.base.src = map[design.base.storagePath];
      (design.layers || []).forEach((l) => { if (l.type === 'image' && map[l.storagePath]) l.src = map[l.storagePath]; });
    } catch (_) { /* keep existing src if offline */ }
    return design;
  }
  function ensureImages() {
    S.layers.filter((l) => l.type === 'image' && !loaded.has(l.src)).forEach((l) => loadImg(l.src).then(render).catch(() => GDG.toast('An image in this design could not be loaded.')));
  }

  // ---------- layers ----------
  const measure = document.createElement('canvas').getContext('2d');
  const fontCss = (l, size) => `${l.weight} ${size}px "${l.font}", "Segoe UI", sans-serif`;
  const textDisplay = (l) => (l.upper ? String(l.text || '').toUpperCase() : String(l.text == null ? '' : l.text));
  function measureLineWidth(ctx2, str, ls) {
    const base = ctx2.measureText(str).width;
    return ls ? base + Math.max(0, str.length - 1) * ls : base;
  }
  function layoutText(l) {
    const centre = l.y + l.h / 2;
    const raw = textDisplay(l);
    const ls = Number(l.ls) || 0;
    if (l.autofit && l.fitMax) {
      measure.font = fontCss(l, l.fitMax);
      const wd = measureLineWidth(measure, raw.replace(/\s*\n\s*/g, ' '), ls);
      l.size = clamp(wd > l.w * 0.995 ? l.fitMax * l.w * 0.995 / wd : l.fitMax, 4, 2000);
    }
    measure.font = fontCss(l, l.size);
    const lines = [];
    raw.split('\n').forEach((par) => {
      let line = '';
      par.split(' ').forEach((word) => {
        const test = line ? line + ' ' + word : word;
        if (line && measureLineWidth(measure, test, ls) > l.w) { lines.push(line); line = word; } else line = test;
      });
      lines.push(line);
    });
    l.h = Math.max(1, lines.length) * l.size * l.lh;
    if (l.autofit && l.fitMax) l.y = centre - l.h / 2;
    return lines;
  }
  function newLayer(type, props) {
    const base = { id: uid(), type, x: 0, y: 0, w: 100, h: 100, rot: 0, opacity: 1, hidden: false, locked: false, patch: false };
    const extra = type === 'text' ? { text: 'Your text', font: 'Google Sans', weight: 700, size: 48, color: '#1e1e1e', align: 'left', lh: 1.2, autofit: false, fitMax: 0, ls: 0, upper: false, bg: null, bgPad: 12, bgRad: 999, shadow: false }
      : type === 'image' ? { src: '', mask: 'none', radius: 0, flipX: false, flipY: false, shadow: false }
      : { fill: '#4285f4', stroke: null, sw: 0, radius: 0, shadow: false };
    return Object.assign(base, extra, props);
  }
  function cleanLayer(l) {
    if (!l || typeof l !== 'object' || !['text', 'image', 'rect', 'ellipse'].includes(l.type)) return null;
    const n = (v, d) => (Number.isFinite(+v) ? +v : d);
    const rawId = String(l.id || '').slice(0, 20);
    const safeId = /^[a-zA-Z0-9_-]{1,20}$/.test(rawId) ? rawId : uid();
    const o = { id: safeId, type: l.type, x: n(l.x, 0), y: n(l.y, 0), w: Math.max(1, n(l.w, 100)), h: Math.max(1, n(l.h, 100)), rot: n(l.rot, 0), opacity: clamp(n(l.opacity, 1), 0, 1), hidden: !!l.hidden, locked: !!l.locked, patch: !!l.patch };
    if (l.type === 'text') {
      const font = FONTS[l.font] ? l.font : 'Google Sans';
      Object.assign(o, {
        text: String(l.text == null ? '' : l.text).slice(0, 2000), font,
        weight: FONTS[font].includes(+l.weight) ? +l.weight : 700,
        size: clamp(n(l.size, 48), 4, 2000), color: isHex(l.color) ? l.color : '#1e1e1e',
        align: ['left', 'center', 'right'].includes(l.align) ? l.align : 'left',
        lh: clamp(n(l.lh, 1.2), 0.6, 3), autofit: !!l.autofit, fitMax: clamp(n(l.fitMax, 0), 0, 2000),
        ls: clamp(n(l.ls, 0), -8, 40), upper: !!l.upper,
        bg: isHex(l.bg) ? l.bg : null, bgPad: clamp(n(l.bgPad, 12), 0, 80), bgRad: clamp(n(l.bgRad, 999), 0, 999),
        shadow: !!l.shadow
      });
    } else if (l.type === 'image') {
      const sp = safeStoragePath(l.storagePath) ? l.storagePath : null;
      if (!safeSrc(l.src) && !sp) return null;
      o.src = safeSrc(l.src) ? l.src : '';
      if (sp) o.storagePath = sp;
      o.mask = ['none', 'rounded', 'circle'].includes(l.mask) ? l.mask : 'none';
      o.radius = clamp(n(l.radius, 0), 0, 2000);
      o.flipX = !!l.flipX; o.flipY = !!l.flipY; o.shadow = !!l.shadow;
    } else {
      Object.assign(o, { fill: l.fill === null ? null : (isHex(l.fill) ? l.fill : '#4285f4'), stroke: isHex(l.stroke) ? l.stroke : null, sw: clamp(n(l.sw, 0), 0, 500), radius: clamp(n(l.radius, 0), 0, 5000), shadow: !!l.shadow });
    }
    return o;
  }
  const selLayer = () => S.layers.find((l) => l.id === S.sel) || null;
  const label = (l) => (l.patch ? 'Cover patch' : l.type === 'text' ? (l.text.replace(/\s+/g, ' ').trim().slice(0, 26) || 'Empty text') : l.type === 'image' ? 'Image' : l.type === 'rect' ? 'Rectangle' : 'Ellipse');

  // ---------- drawing ----------
  function shapePath(c, l) {
    const w = l.w, h = l.h;
    c.beginPath();
    if (l.type === 'ellipse') { c.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); return; }
    const r = Math.min(l.radius || 0, w / 2, h / 2), x = -w / 2, y = -h / 2;
    if (!r) { c.rect(x, y, w, h); return; }
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  // Squeezing a big image into a small area in one step looks soft or sparkly. Image layers (and the base, when
  // exporting small) are first reduced in halving steps to the size they are drawn at, then drawn 1:1.
  let curScale = 1; const hqCache = new Map();
  function scaledFor(im, w, h) {
    const tw = Math.max(1, Math.round(w)), th = Math.max(1, Math.round(h));
    if (tw >= im.naturalWidth * 0.6 || drag) return im;     // not shrinking much, or mid-drag: use the fast path
    const key = im.src + '|' + tw + 'x' + th;
    if (!hqCache.has(key)) { if (hqCache.size > 24) hqCache.delete(hqCache.keys().next().value); hqCache.set(key, ImageUtils.hqScale(im, tw, th)); }
    return hqCache.get(key);
  }
  function roundRectPath(c, x, y, w, h, rad) {
    const r = Math.min(Math.max(0, rad || 0), w / 2, h / 2);
    c.beginPath();
    if (!r) { c.rect(x, y, w, h); return; }
    c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function drawTrackedText(c, str, x, y, ls, align) {
    if (!ls) { c.fillText(str, x, y); return; }
    const total = measureLineWidth(c, str, ls);
    let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
    const prevAlign = c.textAlign;
    c.textAlign = 'left';
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      c.fillText(ch, cx, y);
      cx += c.measureText(ch).width + ls;
    }
    c.textAlign = prevAlign;
  }
  function drawLayer(c, l) {
    if (l.hidden) return;
    c.save();
    c.globalAlpha = l.opacity;
    if (l.shadow) { c.shadowColor = 'rgba(15,23,42,.22)'; c.shadowBlur = 22; c.shadowOffsetY = 8; }
    if (l.type === 'text') layoutText(l);
    c.translate(l.x + l.w / 2, l.y + l.h / 2);
    c.rotate(l.rot * Math.PI / 180);
    if (l.type === 'image') {
      const im = loaded.get(l.src);
      if (im) {
        c.save();
        if (l.mask === 'circle') { c.beginPath(); c.ellipse(0, 0, l.w / 2, l.h / 2, 0, 0, Math.PI * 2); c.clip(); }
        else if (l.mask === 'rounded') { roundRectPath(c, -l.w / 2, -l.h / 2, l.w, l.h, l.radius || 24); c.clip(); }
        if (l.flipX || l.flipY) c.scale(l.flipX ? -1 : 1, l.flipY ? -1 : 1);
        c.drawImage(scaledFor(im, l.w * curScale, l.h * curScale), -l.w / 2, -l.h / 2, l.w, l.h);
        c.restore();
      }
    } else if (l.type === 'text') {
      const lines = layoutText(l);
      const ls = Number(l.ls) || 0;
      c.font = fontCss(l, l.size); c.textBaseline = 'middle'; c.textAlign = l.align;
      const x = l.align === 'left' ? -l.w / 2 : l.align === 'right' ? l.w / 2 : 0, lh = l.size * l.lh;
      if (l.bg) {
        const pad = Number(l.bgPad) || 12;
        const maxW = Math.max(...lines.map((ln) => measureLineWidth(c, ln, ls)), 12);
        const bw = Math.min(l.w + pad * 2, maxW + pad * 2);
        const bh = l.h + pad * 1.1;
        const bx = l.align === 'left' ? -l.w / 2 - pad : l.align === 'right' ? l.w / 2 - bw + pad : -bw / 2;
        c.save();
        c.fillStyle = l.bg;
        roundRectPath(c, bx, -bh / 2, bw, bh, Number(l.bgRad) || 999);
        c.fill();
        c.restore();
      }
      c.fillStyle = l.color;
      lines.forEach((ln, i) => drawTrackedText(c, ln, x, -l.h / 2 + (i + 0.5) * lh, ls, l.align));
    } else {
      shapePath(c, l);
      if (l.fill) { c.fillStyle = l.fill; c.fill(); }
      if (l.stroke && l.sw > 0) { c.shadowColor = 'transparent'; c.strokeStyle = l.stroke; c.lineWidth = l.sw; c.stroke(); }
    }
    c.restore();
  }
  function drawBase(c) {
    if (!S.base) { c.fillStyle = S.bg; c.fillRect(0, 0, S.w, S.h); return; }
    if (S.baseImg) c.drawImage(scaledFor(S.baseImg, S.w * curScale, S.h * curScale), 0, 0, S.w, S.h);
  }
  function paint(c, scale, ui, skipId) {
    curScale = scale;
    c.save(); c.scale(scale, scale);
    drawBase(c);
    S.layers.forEach((l) => { if (l.id !== skipId) drawLayer(c, l); });
    if (ui) drawOverlay(c);
    c.restore();
  }
  const px = () => { const r = cv.getBoundingClientRect(); return r.width ? S.w / r.width : 1; };
  const HANDLES = { nw: [-1, -1], n: [0, -1], ne: [1, -1], e: [1, 0], se: [1, 1], s: [0, 1], sw: [-1, 1], w: [-1, 0] };
  const handlesFor = (l) => (l.type === 'text' ? ['nw', 'ne', 'se', 'sw', 'e', 'w'] : Object.keys(HANDLES));
  const toWorld = (l, lx, ly) => { const r = l.rot * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r); return { x: l.x + l.w / 2 + lx * cos - ly * sin, y: l.y + l.h / 2 + lx * sin + ly * cos }; };
  let snapGuides = { x: [], y: [] };
  function drawOverlay(c) {
    const k = px();
    if (drag && drag.mode === 'move' && (snapGuides.x.length || snapGuides.y.length)) {
      c.save(); c.strokeStyle = '#ea4335'; c.lineWidth = 1.5 * k; c.setLineDash([6 * k, 4 * k]);
      snapGuides.x.forEach((gx) => { c.beginPath(); c.moveTo(gx, 0); c.lineTo(gx, S.h); c.stroke(); });
      snapGuides.y.forEach((gy) => { c.beginPath(); c.moveTo(0, gy); c.lineTo(S.w, gy); c.stroke(); });
      c.restore();
    }
    if (drag && drag.mode === 'draw') {
      const r = rectOf(drag.start, drag.cur);
      c.save(); c.setLineDash([8 * k, 5 * k]); c.lineWidth = 2 * k; c.strokeStyle = '#4285f4'; c.fillStyle = 'rgba(66,133,244,.12)';
      c.fillRect(r.x, r.y, r.w, r.h); c.strokeRect(r.x, r.y, r.w, r.h); c.restore();
    }
    const l = selLayer();
    if (!l || l.hidden) return;
    c.save(); c.translate(l.x + l.w / 2, l.y + l.h / 2); c.rotate(l.rot * Math.PI / 180);
    c.lineWidth = 2 * k; c.strokeStyle = '#4285f4'; c.strokeRect(-l.w / 2, -l.h / 2, l.w, l.h);
    c.beginPath(); c.moveTo(0, -l.h / 2); c.lineTo(0, -l.h / 2 - 26 * k); c.stroke();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(0, -l.h / 2 - 26 * k, 6 * k, 0, Math.PI * 2); c.fill(); c.stroke();
    handlesFor(l).forEach((h) => { const [hx, hy] = HANDLES[h]; c.fillRect(hx * l.w / 2 - 5 * k, hy * l.h / 2 - 5 * k, 10 * k, 10 * k); c.strokeRect(hx * l.w / 2 - 5 * k, hy * l.h / 2 - 5 * k, 10 * k, 10 * k); });
    c.restore();
  }
  let raf = 0;
  function render() { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; ctx.clearRect(0, 0, cv.width, cv.height); paint(ctx, 1, true); }); }
  function composite(skipId) { const t = document.createElement('canvas'); t.width = S.w; t.height = S.h; paint(t.getContext('2d', { willReadFrequently: true }), 1, false, skipId); return t; }

  // ---------- colour sampling ----------
  function sampleRing(rect, skipId) {
    const t = composite(skipId), g = t.getContext('2d', { willReadFrequently: true }), T = 4;
    const strips = [[rect.x - T, rect.y - T, rect.w + 2 * T, T], [rect.x - T, rect.y + rect.h, rect.w + 2 * T, T], [rect.x - T, rect.y, T, rect.h], [rect.x + rect.w, rect.y, T, rect.h]];
    const bins = new Map();
    strips.forEach(([x, y, w, h]) => {
      x = Math.max(0, Math.floor(x)); y = Math.max(0, Math.floor(y)); w = Math.min(S.w - x, Math.ceil(w)); h = Math.min(S.h - y, Math.ceil(h));
      if (w < 1 || h < 1) return;
      const d = g.getImageData(x, y, w, h).data;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 128) continue;
        const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
        const b = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 };
        b.n++; b.r += d[i]; b.g += d[i + 1]; b.b += d[i + 2]; bins.set(key, b);
      }
    });
    let best = null;
    bins.forEach((b) => { if (!best || b.n > best.n) best = b; });
    return best ? rgbHex(Math.round(best.r / best.n), Math.round(best.g / best.n), Math.round(best.b / best.n)) : '#ffffff';
  }
  function pixelAt(pt) {
    const g = composite().getContext('2d', { willReadFrequently: true });
    const d = g.getImageData(clamp(Math.floor(pt.x), 0, S.w - 1), clamp(Math.floor(pt.y), 0, S.h - 1), 1, 1).data;
    return rgbHex(d[0], d[1], d[2]);
  }
  const contrastText = (hex) => (GDG.lum(hex) > 0.4 ? '#1e1e1e' : '#ffffff');

  // ---------- history ----------
  const hist = { stack: [], i: -1 };
  let commitT = 0, saveT = 0;
  const snapshot = () => ({ name: S.name, w: S.w, h: S.h, bg: S.bg, base: S.base ? { ...S.base } : null, layers: S.layers.map((l) => ({ ...l })) });
  function updateUndo() { $('#btnUndo').disabled = hist.i <= 0; $('#btnRedo').disabled = hist.i >= hist.stack.length - 1; }
  function commit(initial) {
    clearTimeout(commitT); commitT = 0;
    hist.stack = hist.stack.slice(0, hist.i + 1); hist.stack.push(snapshot());
    if (hist.stack.length > 80) hist.stack.shift();
    hist.i = hist.stack.length - 1; updateUndo();
    if (!initial) { S.dirty = true; scheduleSave(); }
  }
  function touch() { render(); S.dirty = true; clearTimeout(commitT); commitT = setTimeout(() => commit(), 500); }
  async function restore(s) {
    if (typeof s.name === 'string') { S.name = s.name; $('#dName').value = S.name; }
    S.w = s.w; S.h = s.h; S.bg = s.bg; S.layers = s.layers.map((l) => ({ ...l }));
    if ((S.base && S.base.src) !== (s.base && s.base.src) || (S.base && S.base.storagePath) !== (s.base && s.base.storagePath)) {
      S.base = s.base ? { ...s.base } : null;
      await refreshSignedSources(S);
      try { S.baseImg = S.base ? await loadImg(S.base.src) : null; }
      catch (_) { S.baseImg = null; GDG.toast('Could not reload base image.'); }
    }
    if (!selLayer()) S.sel = null;
    sizeCanvas(); ensureImages(); renderAll(); scheduleSave();
  }
  async function undo() { if (commitT) commit(); if (hist.i > 0) { hist.i--; await restore(hist.stack[hist.i]); updateUndo(); } }
  async function redo() { if (hist.i < hist.stack.length - 1) { hist.i++; await restore(hist.stack[hist.i]); updateUndo(); } }

  // ---------- storage (IndexedDB) ----------
  // Two stores: "designs" holds the heavy data (layers, embedded images); "meta" is a small index (name, size,
  // thumbnail). The My designs list and the resume offer read only the index, so they stay instant with many designs.
  const metaOf = (d) => ({ id: d.id, name: d.name, updated: d.updated, w: d.w, h: d.h, thumb: d.thumb || '', baseKey: (d.base && d.base.key) || null,
    baseLabel: (d.base && d.base.label) || '', layerCount: (d.layers || []).length,
    bytes: ((d.base && d.base.src && d.base.src.length) || 0) + (d.layers || []).reduce((n, l) => n + (l.src ? l.src.length : 0) + 200, 0) });
  const DB = (function () {
    let p;
    const open = () => p || (p = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error('IndexedDB unavailable'));
      const r = indexedDB.open('gdg-editor', 2);
      r.onupgradeneeded = (e) => {
        const db = r.result;
        if (!db.objectStoreNames.contains('designs')) db.createObjectStore('designs', { keyPath: 'id' });
        const ms = db.createObjectStore('meta', { keyPath: 'id' });
        if (e.oldVersion >= 1) {   // build the index for designs saved by the previous version
          r.transaction.objectStore('designs').openCursor().onsuccess = (ev) => { const c = ev.target.result; if (c) { ms.put(metaOf(c.value)); c.continue(); } };
        }
      };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = async (stores, mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(stores, mode); const rq = fn(...stores.map((s) => t.objectStore(s))); t.oncomplete = () => res(rq && 'result' in rq ? rq.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); }); };
    return {
      put: (d) => tx(['designs', 'meta'], 'readwrite', (ds, ms) => { ms.put(metaOf(d)); return ds.put(d); }),
      get: (id) => tx(['designs'], 'readonly', (ds) => ds.get(id)),
      all: () => tx(['meta'], 'readonly', (ms) => ms.getAll()),
      del: (id) => tx(['designs', 'meta'], 'readwrite', (ds, ms) => { ms.delete(id); return ds.delete(id); }),
    };
  })();
  const setStatus = (t) => { $('#saveStatus').textContent = t; };
  function record(withThumb) {
    const r = { id: S.id, name: S.name, updated: Date.now(), w: S.w, h: S.h, bg: S.bg, base: S.base ? { ...S.base } : null, layers: S.layers.map((l) => ({ ...l })) };
    if (withThumb) {
      try {
        const t = document.createElement('canvas'), k = 320 / S.w; t.width = 320; t.height = Math.max(1, Math.round(S.h * k));
        const c = t.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, t.width, t.height); paint(c, k, false);
        r.thumb = t.toDataURL('image/jpeg', 0.7);
      } catch (_) { r.thumb = ''; }
    }
    return r;
  }
  function scheduleSave() { setStatus('Unsaved changes…'); clearTimeout(saveT); saveT = setTimeout(saveNow, 1200); }
  async function saveNow() {
    if (!S.ready) return;
    try { await DB.put(record(true)); S.dirty = false; setStatus('Saved on this device'); }
    catch (e) { setStatus('Autosave unavailable. Use Save project file.'); }
  }
  function cleanDesign(d) {
    if (!d || typeof d !== 'object') throw new Error('Not a design file');
    const n = (v, a, b, def) => (Number.isFinite(+v) ? clamp(+v, a, b) : def);
    const out = { id: uid(), name: String(d.name || 'Imported design').slice(0, 80), w: Math.round(n(d.w, 16, 8000, 1080)), h: Math.round(n(d.h, 16, 8000, 1080)), bg: isHex(d.bg) ? d.bg : '#ffffff', base: null, layers: [] };
    if (d.base && (d.base.src || d.base.storagePath)) {
      const sp = safeStoragePath(d.base.storagePath) ? d.base.storagePath : null;
      if (!safeSrc(d.base.src) && !sp) throw new Error('This file points at an image that is not allowed.');
      out.base = { src: safeSrc(d.base.src) ? d.base.src : '', storagePath: sp, label: String(d.base.label || '').slice(0, 80), key: d.base.key ? String(d.base.key).slice(0, 120) : null, svg: !!d.base.svg };
    }
    out.layers = (Array.isArray(d.layers) ? d.layers : []).slice(0, 300).map(cleanLayer).filter(Boolean);
    return out;
  }
  async function loadDesign(d, keepId) {
    const c = cleanDesign(d);
    await refreshSignedSources(c);
    Object.assign(S, { id: keepId || c.id, name: c.name, w: c.w, h: c.h, bg: c.bg, base: c.base, layers: c.layers, sel: null });
    S.baseImg = c.base && c.base.src ? await loadImg(c.base.src) : null;
    afterLoad();
  }

  // ---------- canvas size / zoom ----------
  function sizeCanvas() { cv.width = S.w; cv.height = S.h; applyZoom(); $('#cSize').textContent = `${S.w} × ${S.h} px`; $('#bgRow').hidden = !!S.base; if (!S.base) $('#cBg').value = S.bg; }
  function fitZoom() { const st = $('#stage'); return clamp(Math.min((st.clientWidth - 48) / S.w, (st.clientHeight - 48) / S.h), 0.02, 1); }
  function applyZoom() { if (S.fit) S.zoom = fitZoom(); cv.style.width = Math.round(S.w * S.zoom) + 'px'; cv.style.height = Math.round(S.h * S.zoom) + 'px'; $('#zLabel').textContent = S.fit ? 'Fit' : Math.round(S.zoom * 100) + '%'; render(); }
  function setZoom(z) { S.fit = false; S.zoom = clamp(z, 0.05, 4); applyZoom(); }
  window.addEventListener('resize', () => { if (S.ready && S.fit) applyZoom(); });

  function afterLoad() {
    S.ready = true; S.dirty = false;
    $('#empty').hidden = true; $('#cvWrap').hidden = false;
    $('#dName').value = S.name;
    S.fit = true; sizeCanvas(); ensureImages();
    hist.stack = []; hist.i = -1; commit(true);
    renderAll(); setStatus('');
  }
  async function newFromChoice(c) {
    S.id = uid(); S.layers = []; S.sel = null;
    if (c.blank) {
      S.base = null; S.baseImg = null; S.w = c.blank.w; S.h = c.blank.h; S.bg = '#ffffff'; S.name = c.blank.label || 'Blank design';
    } else {
      S.base = { src: c.src, storagePath: safeStoragePath(c.storagePath) ? c.storagePath : null, label: c.label || '', key: c.key || null, svg: !!c.svg };
      S.baseImg = await loadImg(c.src);
      let w = S.baseImg.naturalWidth || 1024, h = S.baseImg.naturalHeight || 1024;
      if (c.svg) { const k = Math.max(1, Math.ceil(1600 / Math.max(w, h))); w *= k; h *= k; }
      S.w = Math.round(w); S.h = Math.round(h); S.name = (c.label || 'Design') + ' (edited)';
    }
    afterLoad();
  }

  // ---------- geometry / hit testing ----------
  const pos = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * S.w / r.width, y: (e.clientY - r.top) * S.h / r.height }; };
  const rectOf = (a, b) => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });
  function toLocal(l, pt) { const r = -l.rot * Math.PI / 180, dx = pt.x - (l.x + l.w / 2), dy = pt.y - (l.y + l.h / 2); return { x: dx * Math.cos(r) - dy * Math.sin(r), y: dx * Math.sin(r) + dy * Math.cos(r) }; }
  function hitLayer(pt) {
    for (let i = S.layers.length - 1; i >= 0; i--) { const l = S.layers[i]; if (l.hidden || l.locked) continue; const p = toLocal(l, pt); if (Math.abs(p.x) <= l.w / 2 && Math.abs(p.y) <= l.h / 2) return l; }
    return null;
  }
  function hitHandle(l, pt) {
    const k = px(), rad = 9 * k;
    const rot = toWorld(l, 0, -l.h / 2 - 26 * k);
    if (Math.hypot(pt.x - rot.x, pt.y - rot.y) < rad) return 'rot';
    for (const h of handlesFor(l)) { const [hx, hy] = HANDLES[h], w = toWorld(l, hx * l.w / 2, hy * l.h / 2); if (Math.hypot(pt.x - w.x, pt.y - w.y) < rad) return h; }
    return null;
  }
  const CURSORS = { nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', rot: 'grab' };

  function doResize(pt) {
    const d = drag, o = d.orig, l = selLayer(); if (!l) return;
    const rad = o.rot * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
    const dx = pt.x - d.start.x, dy = pt.y - d.start.y, ldx = dx * cos + dy * sin, ldy = -dx * sin + dy * cos, hd = d.handle;
    const E = hd.includes('e'), W = hd.includes('w'), N = hd.includes('n'), Sx = hd.includes('s');
    let nw = o.w, nh = o.h;
    if (E) nw = o.w + ldx; if (W) nw = o.w - ldx; if (Sx) nh = o.h + ldy; if (N) nh = o.h - ldy;
    const corner = (E || W) && (N || Sx);
    if (corner) { const s = Math.max(0.02, (nw / o.w + nh / o.h) / 2); nw = o.w * s; nh = o.h * s; }
    nw = Math.max(8, nw); nh = Math.max(8, nh);
    if (l.type === 'text') {
      if (corner) { l.size = clamp(o.size * (nw / o.w), 4, 2000); l.autofit = false; }
      l.w = nw; layoutText(l); nh = l.h;
    } else { l.w = nw; l.h = nh; }
    const cxl = (E ? 1 : W ? -1 : 0) * (nw - o.w) / 2, cyl = (Sx ? 1 : N ? -1 : 0) * (nh - o.h) / 2;
    const ncx = o.x + o.w / 2 + cxl * cos - cyl * sin, ncy = o.y + o.h / 2 + cxl * sin + cyl * cos;
    l.x = ncx - l.w / 2; l.y = ncy - l.h / 2;
  }
  function doMove(pt) {
    const l = selLayer(), o = drag.orig; if (!l) return;
    let x = o.x + pt.x - drag.start.x, y = o.y + pt.y - drag.start.y;
    const t = 8 * px();
    snapGuides = { x: [], y: [] };
    for (const [v, target] of [[x, 0], [x + l.w / 2, S.w / 2], [x + l.w, S.w]]) {
      if (Math.abs(v - target) < t) { x += target - v; snapGuides.x.push(target); break; }
    }
    for (const [v, target] of [[y, 0], [y + l.h / 2, S.h / 2], [y + l.h, S.h]]) {
      if (Math.abs(v - target) < t) { y += target - v; snapGuides.y.push(target); break; }
    }
    l.x = x; l.y = y;
  }

  cv.addEventListener('pointerdown', (e) => {
    if (!S.ready || e.button > 0) return;
    const pt = pos(e);
    cv.setPointerCapture(e.pointerId);
    if (picking) {
      const cb = picking; picking = null; cv.style.cursor = ''; hint('');
      try { cb(pixelAt(pt)); } catch (_) { GDG.toast('Could not sample color from this image.'); }
      return;
    }
    if (['rect', 'ellipse', 'replace'].includes(S.tool)) { drag = { mode: 'draw', start: pt, cur: pt }; return; }
    if (S.tool === 'text') { addText(pt); setTool('select'); return; }
    const sel = selLayer();
    if (sel) {
      const hd = hitHandle(sel, pt);
      if (hd) { drag = { mode: hd === 'rot' ? 'rotate' : 'resize', handle: hd, start: pt, orig: { ...sel }, moved: false }; return; }
    }
    const hit = hitLayer(pt);
    if (hit) { select(hit.id); drag = { mode: 'move', start: pt, orig: { x: hit.x, y: hit.y }, moved: false }; } else select(null);
  });
  cv.addEventListener('pointermove', (e) => {
    const pt = pos(e);
    if (!drag) {
      if (!picking && S.tool === 'select' && S.ready) { const sel = selLayer(); const hd = sel && hitHandle(sel, pt); cv.style.cursor = hd ? CURSORS[hd] : hitLayer(pt) ? 'move' : ''; }
      return;
    }
    if (drag.mode === 'draw') { drag.cur = pt; render(); return; }
    drag.moved = true;
    if (drag.mode === 'move') doMove(pt);
    else if (drag.mode === 'resize') doResize(pt);
    else if (drag.mode === 'rotate') {
      const o = drag.orig; let a = Math.atan2(pt.y - (o.y + o.h / 2), pt.x - (o.x + o.w / 2)) * 180 / Math.PI + 90;
      if (e.shiftKey) a = Math.round(a / 15) * 15;
      const l = selLayer(); if (l) l.rot = Math.round((((a % 360) + 360) % 360) * 10) / 10;
    }
    syncGeom(); render();
  });
  function endDrag() {
    if (!drag) return;
    const d = drag; drag = null; snapGuides = { x: [], y: [] };
    if (d.mode === 'draw') {
      const r = rectOf(d.start, d.cur);
      if (r.w > 6 && r.h > 6) { if (S.tool === 'replace') replaceArea(r); else addShape(S.tool, r); }
      setTool('select'); render(); return;
    }
    if (d.moved) { commit(); renderLayers(); }
  }
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('dblclick', () => { const l = selLayer(); if (l && l.type === 'text') { const t = $('#pText'); if (t) { t.focus(); t.select(); } } });

  // ---------- adding things ----------
  function addLayer(l) { S.layers.push(l); S.sel = l.id; commit(); renderAll(); }
  function addText(pt) {
    const size = Math.max(24, Math.round(S.h * 0.07)), w = Math.max(200, S.w * 0.4);
    const l = newLayer('text', { x: clamp(pt.x, 0, S.w - 40), y: clamp(pt.y, 0, S.h - 20), w, size });
    layoutText(l); addLayer(l); focusText();
  }
  function addShape(type, r) { addLayer(newLayer(type, { x: r.x, y: r.y, w: r.w, h: r.h })); }
  function replaceArea(r) {
    const pad = 2;
    let bg = '#ffffff';
    try { bg = sampleRing(r); } catch (_) { GDG.toast('Could not auto-match background; using white.'); }
    const area = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), w: r.w + 2 * pad, h: r.h + 2 * pad };
    const patch = newLayer('rect', { patch: true, x: area.x, y: area.y, w: area.w, h: area.h, fill: bg });
    const t = newLayer('text', { x: r.x, y: r.y, w: r.w, text: 'SR University', size: clamp(Math.round(r.h * 0.62), 8, 400), weight: 500, color: contrastText(bg) });
    t.autofit = true; t.fitMax = t.size;
    layoutText(t); t.y = r.y + (r.h - t.h) / 2;
    S.layers.push(patch, t); S.sel = t.id; commit(); renderAll(); focusText();
  }
  function focusText() { setTimeout(() => { const t = $('#pText'); if (t) { t.focus(); t.select(); } }, 30); }
  async function insertImage() {
    const c = await openPicker('image'); if (!c || c.blank) return;
    try {
      const im = await loadImg(c.src);
      let w = im.naturalWidth || 400, h = im.naturalHeight || 400;
      const k = Math.min(1, (S.w * 0.4) / w, (S.h * 0.6) / h); w = Math.max(20, w * k); h = Math.max(20, h * k);
      addLayer(newLayer('image', { src: c.src, storagePath: safeStoragePath(c.storagePath) ? c.storagePath : null, x: (S.w - w) / 2, y: (S.h - h) / 2, w, h }));
    } catch (e) { GDG.toast('That image could not be loaded.'); }
  }

  // ---------- selection / tools ----------
  function select(id) { S.sel = id; renderPanel(); renderLayers(); render(); }
  const HINTS = { replace: 'Drag a box over the text you want to replace.', text: 'Click where the text should go.', rect: 'Drag to draw a rectangle.', ellipse: 'Drag to draw an ellipse.' };
  let hintEl = null;
  function hint(t) { if (!hintEl) { hintEl = document.createElement('div'); hintEl.className = 'hint-pill'; hintEl.setAttribute('role', 'status'); document.body.appendChild(hintEl); } hintEl.hidden = !t; hintEl.textContent = t || ''; }
  function setTool(t) {
    if (t === 'image') { S.tool = 'select'; syncTools(); insertImage(); return; }
    if (t !== 'select' && !S.ready) { GDG.toast('Open an asset first.'); return; }
    S.tool = t; picking = null; syncTools(); hint(HINTS[t] || ''); cv.style.cursor = t === 'select' ? '' : 'crosshair';
  }
  function syncTools() { $$('.tool').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tool === S.tool))); }
  $$('.tool').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
  function startPick(cb) { picking = cb; cv.style.cursor = 'crosshair'; hint('Click anywhere on the design to pick that colour.'); }

  // ---------- panels ----------
  const palette = () => [...GDG.allColors().map((c) => c.hex), '#ffffff', '#000000'];
  function colorField(prop, lab, val, none) {
    return `<div class="fld"><label>${lab}</label><div class="pal">${none ? `<button type="button" data-none="${prop}" title="No ${lab.toLowerCase()}" aria-label="No ${lab.toLowerCase()}"></button>` : ''}${palette().map((h) => `<button type="button" data-prop="${prop}" data-val="${h}" style="background:${h}" title="${h}" aria-label="${h}"></button>`).join('')}</div>
      <div class="row"><input type="color" data-p="${prop}" value="${isHex(val) ? val : '#000000'}" aria-label="${lab} custom colour"><button class="sm" type="button" data-pick="${prop}">Pick from image</button></div></div>`;
  }
  const num = (p, lab, v, min, max, step, ro) => `<div class="fld"><label for="n_${p}">${lab}</label><input id="n_${p}" type="number" data-p="${p}" value="${Math.round(v * 100) / 100}" min="${min}" max="${max}" step="${step || 1}"${ro ? ' readonly' : ''}></div>`;
  function renderPanel() {
    const card = $('#propsCard'), l = selLayer();
    if (!l) { card.innerHTML = S.ready ? '<h2>Properties</h2><p class="empty-props"><b>Click a layer</b> on the design to edit it, or use the tools above. Try <b>Replace text</b> and drag over the placeholder text.</p>' : '<h2>Properties</h2><p class="empty-props">Open an asset to start editing.</p>'; return; }
    let h = `<h2>${l.patch ? 'Cover patch' : l.type === 'text' ? 'Text' : l.type === 'image' ? 'Image' : l.type === 'rect' ? 'Rectangle' : 'Ellipse'}</h2>`;
    if (l.type === 'text') {
      h += `<div class="fld"><label for="pText">Text</label><textarea id="pText" data-p="text" maxlength="2000">${esc(l.text)}</textarea></div>
        <div class="row2"><div class="fld"><label for="pFont">Font</label><select id="pFont" data-p="font">${Object.keys(FONTS).map((f) => `<option${f === l.font ? ' selected' : ''}>${f}</option>`).join('')}</select></div>
        <div class="fld"><label for="pWeight">Weight</label><select id="pWeight" data-p="weight">${FONTS[l.font].map((w) => `<option value="${w}"${w === l.weight ? ' selected' : ''}>${{ 400: 'Regular', 500: 'Medium', 600: 'SemiBold', 700: 'Bold' }[w]}</option>`).join('')}</select></div></div>
        <div class="row3">${num('size', 'Size', l.size, 4, 2000, 1)}${num('lh', 'Line ht', l.lh, 0.6, 3, 0.05)}${num('ls', 'Spacing', l.ls || 0, -8, 40, 0.5)}</div>
        <div class="row2"><label class="chk"><input type="checkbox" data-p="autofit"${l.autofit ? ' checked' : ''}> Fit 1 line</label><label class="chk"><input type="checkbox" data-p="upper"${l.upper ? ' checked' : ''}> UPPERCASE</label></div>
        <label class="chk"><input type="checkbox" data-p="shadow"${l.shadow ? ' checked' : ''}> Soft shadow</label>
        <div class="fld"><label>Align</label><div class="seg2">${['left', 'center', 'right'].map((a) => `<button type="button" data-align="${a}" aria-pressed="${l.align === a}">${a[0].toUpperCase() + a.slice(1)}</button>`).join('')}</div></div>
        ${colorField('color', 'Text colour', l.color)}
        ${colorField('bg', 'Background pill', l.bg, true)}
        ${l.bg ? `<div class="row2">${num('bgPad', 'Pill pad', l.bgPad ?? 12, 0, 80, 1)}${num('bgRad', 'Pill radius', l.bgRad ?? 999, 0, 999, 1)}</div>` : ''}`;
    } else if (l.type === 'image') {
      h += `<div class="fld"><label>Photo / Shape mask</label><div class="seg2">${[['none', 'None'], ['rounded', 'Rounded'], ['circle', 'Circle']].map(([k, lbl]) => `<button type="button" data-mask="${k}" aria-pressed="${(l.mask || 'none') === k}">${lbl}</button>`).join('')}</div></div>
        ${l.mask === 'rounded' ? num('radius', 'Corner radius (px)', l.radius || 24, 0, 2000, 2) : ''}
        <div class="acts" style="margin-bottom:10px">
          <button class="sm" type="button" data-act="replaceImg">Replace image</button>
          <button class="sm" type="button" data-act="flipX">${l.flipX ? 'Unflip H' : 'Flip H'}</button>
          <button class="sm" type="button" data-act="flipY">${l.flipY ? 'Unflip V' : 'Flip V'}</button>
        </div>
        <label class="chk"><input type="checkbox" data-p="shadow"${l.shadow ? ' checked' : ''}> Soft shadow</label>`;
    } else {
      h += colorField('fill', 'Fill', l.fill, true) + colorField('stroke', 'Outline', l.stroke, true)
        + `<div class="row2">${num('sw', 'Outline (px)', l.sw, 0, 500, 1)}${l.type === 'rect' ? num('radius', 'Corner radius', l.radius, 0, 5000, 1) : ''}</div>
        <label class="chk"><input type="checkbox" data-p="shadow"${l.shadow ? ' checked' : ''}> Soft shadow</label>`;
      if (l.patch) h += '<div class="acts" style="margin-bottom:10px"><button class="sm" type="button" data-act="match">Match background</button></div>';
    }
    h += `<div class="fld"><label>Align on canvas</label><div class="align-bar">
        <button type="button" data-c-align="left" title="Align left">L</button>
        <button type="button" data-c-align="cx" title="Center horizontally">C</button>
        <button type="button" data-c-align="right" title="Align right">R</button>
        <button type="button" data-c-align="top" title="Align top">T</button>
        <button type="button" data-c-align="cy" title="Center vertically">M</button>
        <button type="button" data-c-align="bottom" title="Align bottom">B</button>
      </div></div>
      <div class="row3">${num('x', 'X', l.x, -99999, 99999)}${num('y', 'Y', l.y, -99999, 99999)}${num('w', 'Width', l.w, 1, 99999)}</div>
      <div class="row3">${num('h', 'Height', l.h, 1, 99999, 1, l.type === 'text')}${num('rot', 'Rotate°', l.rot, -360, 360, 1)}${num('opacity', 'Opacity %', l.opacity * 100, 0, 100, 1)}</div>
      <div class="acts">
        <button class="sm" type="button" data-act="lock">${l.locked ? 'Unlock' : 'Lock'}</button>
        <button class="sm" type="button" data-act="rot0">0°</button>
        <button class="sm" type="button" data-act="dup">Duplicate</button>
        <button class="sm" type="button" data-act="fwd">Fwd</button>
        <button class="sm" type="button" data-act="back">Back</button>
        <button class="sm" type="button" data-act="front">Front</button>
        <button class="sm" type="button" data-act="toBack">To back</button>
        <button class="sm danger" type="button" data-act="del">Delete</button>
      </div>`;
    card.innerHTML = h;
  }
  function syncGeom() {
    const l = selLayer(); if (!l) return;
    ['x', 'y', 'w', 'h', 'rot', 'size'].forEach((p) => { const el = $('#n_' + p); if (el && document.activeElement !== el) el.value = Math.round(l[p] * 100) / 100; });
  }
  function renderLayers() {
    const box = $('#layers');
    if (!S.layers.length) { box.innerHTML = '<p class="hint">No layers yet. The base asset sits underneath everything.</p>'; return; }
    box.innerHTML = S.layers.slice().reverse().map((l) => `<div class="lrow${l.locked ? ' is-locked' : ''}" role="option" tabindex="0" data-id="${esc(l.id)}" aria-selected="${l.id === S.sel}">
      <span>${svgIcon(l.type)}</span><span class="t">${esc(label(l))}</span>
      <button type="button" class="${l.locked ? 'is-on' : ''}" data-lock="${esc(l.id)}" aria-label="${l.locked ? 'Unlock' : 'Lock'} layer">${svgIcon(l.locked ? 'lock' : 'unlock')}</button>
      <button type="button" data-eye="${esc(l.id)}" aria-label="${l.hidden ? 'Show' : 'Hide'} layer">${svgIcon(l.hidden ? 'eyeoff' : 'eye')}</button></div>`).join('');
  }
  function renderAll() { renderPanel(); renderLayers(); render(); }

  $('#layers').addEventListener('click', (e) => {
    const lk = e.target.closest('[data-lock]');
    if (lk) { const l = S.layers.find((x) => x.id === lk.dataset.lock); if (l) { l.locked = !l.locked; commit(); renderAll(); } return; }
    const eye = e.target.closest('[data-eye]');
    if (eye) { const l = S.layers.find((x) => x.id === eye.dataset.eye); if (l) { l.hidden = !l.hidden; commit(); renderLayers(); render(); } return; }
    const row = e.target.closest('[data-id]'); if (row) select(row.dataset.id);
  });
  $('#layers').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.id) { e.preventDefault(); select(e.target.dataset.id); } });

  const propsCard = $('#propsCard');
  propsCard.addEventListener('input', (e) => {
    const el = e.target, p = el.dataset.p, l = selLayer(); if (!p || !l) return;
    let v = el.value;
    if (el.type === 'checkbox') { v = el.checked; if (p === 'autofit' && v) l.fitMax = l.size; }
    if (el.type === 'number') { v = parseFloat(v); if (Number.isNaN(v)) return; if (p === 'opacity') v /= 100; }
    if (p === 'weight') v = parseInt(v, 10);
    if (p === 'size') { v = clamp(v, 4, 2000); l.autofit = false; const cb = $('[data-p=autofit]', propsCard); if (cb) cb.checked = false; }
    if (p === 'w' || p === 'h') v = Math.max(1, v);
    l[p] = v;
    if (l.type === 'text') {
      if (p === 'font') { if (!FONTS[l.font].includes(l.weight)) l.weight = 700; layoutText(l); renderPanel(); render(); touch(); renderLayers(); return; }
      layoutText(l); if (p !== 'h') { const hEl = $('#n_h'); if (hEl) hEl.value = Math.round(l.h * 100) / 100; }
      if (p === 'text') renderLayers();
    }
    touch();
  });
  propsCard.addEventListener('click', (e) => {
    const l = selLayer(); if (!l) return;
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.prop) { l[b.dataset.prop] = b.dataset.val; commit(); renderPanel(); render(); return; }
    if (b.dataset.none) { l[b.dataset.none] = null; commit(); renderPanel(); render(); return; }
    if (b.dataset.align) { l.align = b.dataset.align; commit(); renderPanel(); render(); return; }
    if (b.dataset.mask) { l.mask = b.dataset.mask; if (l.mask === 'rounded' && !l.radius) l.radius = 24; commit(); renderPanel(); render(); return; }
    if (b.dataset.cAlign) {
      const ca = b.dataset.cAlign;
      if (ca === 'left') l.x = 0;
      else if (ca === 'cx') l.x = (S.w - l.w) / 2;
      else if (ca === 'right') l.x = S.w - l.w;
      else if (ca === 'top') l.y = 0;
      else if (ca === 'cy') l.y = (S.h - l.h) / 2;
      else if (ca === 'bottom') l.y = S.h - l.h;
      commit(); syncGeom(); render(); return;
    }
    if (b.dataset.pick) { const prop = b.dataset.pick; startPick((hex) => { const t = selLayer(); if (t) { t[prop] = hex; commit(); renderPanel(); render(); } hint(''); }); return; }
    const act = b.dataset.act; if (!act) return;
    const i = S.layers.indexOf(l);
    if (act === 'del') deleteSel();
    else if (act === 'dup') dupSel();
    else if (act === 'lock') { l.locked = !l.locked; commit(); renderAll(); }
    else if (act === 'rot0') { l.rot = 0; commit(); syncGeom(); render(); }
    else if (act === 'flipX') { l.flipX = !l.flipX; commit(); renderPanel(); render(); }
    else if (act === 'flipY') { l.flipY = !l.flipY; commit(); renderPanel(); render(); }
    else if (act === 'replaceImg') {
      openPicker('image').then(async (c) => {
        if (!c || c.blank) return;
        try {
          await loadImg(c.src);
          l.src = c.src;
          l.storagePath = safeStoragePath(c.storagePath) ? c.storagePath : null;
          commit(); renderAll(); GDG.toast('Image replaced');
        } catch (_) { GDG.toast('Could not load replacement image.'); }
      });
    }
    else if (act === 'match') {
      const t = S.layers[i];
      try { t.fill = sampleRing({ x: t.x, y: t.y, w: t.w, h: t.h }, t.id); commit(); renderPanel(); render(); }
      catch (_) { GDG.toast('Could not sample background color from this image.'); }
    }
    else {
      const to = act === 'fwd' ? Math.min(S.layers.length - 1, i + 1)
        : act === 'back' ? Math.max(0, i - 1)
        : act === 'toBack' ? 0
        : S.layers.length - 1;
      S.layers.splice(i, 1); S.layers.splice(to, 0, l); commit(); renderLayers(); render();
    }
  });
  function deleteSel() { const l = selLayer(); if (!l) return; S.layers = S.layers.filter((x) => x !== l); S.sel = null; commit(); renderAll(); }
  function dupSel() { const l = selLayer(); if (!l) return; const c = { ...l, id: uid(), x: l.x + 20, y: l.y + 20 }; addLayer(c); }

  // canvas settings
  $('#cBg').addEventListener('input', (e) => { S.bg = e.target.value; touch(); });
  $('#cBg').addEventListener('change', () => commit());
  $('#cScale').addEventListener('change', (e) => {
    const f = parseFloat(e.target.value); e.target.value = ''; if (!f || !S.ready) return;
    if (S.w * f > 8000 || S.h * f > 8000) { GDG.toast('That would be larger than 8000 px.'); return; }
    S.w = Math.round(S.w * f); S.h = Math.round(S.h * f);
    S.layers.forEach((l) => { l.x *= f; l.y *= f; l.w *= f; l.h *= f; if (l.size) l.size *= f; if (l.fitMax) l.fitMax *= f; if (l.sw) l.sw *= f; if (l.radius) l.radius *= f; });
    sizeCanvas(); commit(); renderAll();
  });
  $('#dName').addEventListener('input', (e) => { S.name = e.target.value.slice(0, 80) || 'Untitled design'; if (S.ready) scheduleSave(); });

  // toolbar
  $('#btnUndo').addEventListener('click', undo); $('#btnRedo').addEventListener('click', redo);
  $('#zIn').addEventListener('click', () => setZoom(S.zoom * 1.25)); $('#zOut').addEventListener('click', () => setZoom(S.zoom / 1.25));
  $('#zFit').addEventListener('click', () => { if (S.fit) setZoom(1); else { S.fit = true; applyZoom(); } });
  $('#btnStart').addEventListener('click', () => startNew('library'));
  $('#emptyStart').addEventListener('click', () => startNew('library'));
  $('#btnTplQuick')?.addEventListener('click', () => startNew('sru'));
  $('#emptyTpl')?.addEventListener('click', () => startNew('sru'));
  $('#btnMine').addEventListener('click', openMine);

  // ---------- export / project files ----------
  function download(blob, name) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000); }
  $('#btnExport').addEventListener('click', async () => {
    if (!S.ready) { GDG.toast('Open an asset first.'); return; }
    try {
      await fontsReady;
      const fmt = $('#xFmt').value, sc = parseFloat($('#xScale').value);
      const W = Math.round(S.w * sc), H = Math.round(S.h * sc);
      if (W * H > 100e6) { GDG.toast('That export is too large. Choose a smaller size.'); return; }
      const out = document.createElement('canvas'); out.width = W; out.height = H;
      const c = out.getContext('2d');
      if (fmt === 'jpeg') { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); }
      paint(c, sc, false);
      out.toBlob((blob) => {
        if (!blob) { GDG.toast('Export failed. Try a smaller size or PNG.'); return; }
        download(blob, `${slug(S.name)}.${fmt === 'jpeg' ? 'jpg' : fmt}`);
        GDG.toast(`Exported ${W} × ${H} ${fmt === 'jpeg' ? 'JPG' : fmt.toUpperCase()}`);
        window.GDGBrandPortal?.logAction?.('export_editor', `${slug(S.name)}.${fmt === 'jpeg' ? 'jpg' : fmt}`);
      }, 'image/' + fmt, 0.92);
    } catch (err) {
      GDG.toast('Export failed: ' + (err?.message || 'canvas could not export this image.'));
    }
  });
  $('#btnSaveFile').addEventListener('click', () => { if (!S.ready) return; download(new Blob([JSON.stringify(record(false))], { type: 'application/json' }), `${slug(S.name)}.gdg-design.json`); });
  $('#btnOpenFile').addEventListener('click', () => $('#fileProject').click());
  $('#fileProject').addEventListener('change', async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { if (f.size > 60e6) throw new Error('File is too large.'); await loadDesign(JSON.parse(await f.text())); GDG.toast('Design opened'); scheduleSave(); }
    catch (err) { GDG.toast('Could not open that file: ' + (err.message || 'invalid')); }
  });

  // ---------- modals: picker and My designs ----------
  function modal(titleText) {
    const root = document.createElement('div'); root.className = 'pk'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', titleText);
    root.innerHTML = `<div class="pk-card"><div class="pk-head"><h2>${esc(titleText)}</h2><button class="btn btn-sm icon-btn" data-close type="button" aria-label="Close">×</button></div><div class="pk-tabs" role="tablist"></div><div class="pk-body"></div></div>`;
    document.body.appendChild(root); document.body.style.overflow = 'hidden';
    const opener = document.activeElement;
    const close = () => { root.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', onKey); if (opener && opener.focus) opener.focus(); if (root._onClose) root._onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    document.addEventListener('keydown', onKey);
    root.addEventListener('click', (e) => { if (e.target === root || e.target.closest('[data-close]')) close(); });
    root.close = close; root.tabs = root.querySelector('.pk-tabs'); root.body = root.querySelector('.pk-body');
    setTimeout(() => root.querySelector('[data-close]').focus(), 0);
    return root;
  }
  function readFile(file, maxSide) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Please choose an image file.'));
      if (file.size > 40e6) return reject(new Error('That image is over 40 MB.'));
      const fr = new FileReader();
      fr.onerror = () => reject(new Error('Could not read the file.'));
      fr.onload = () => {
        const url = fr.result;
        if (file.type === 'image/svg+xml' || !maxSide) return resolve(url);
        const im = new Image();
        im.onload = () => {
          const k = Math.min(1, maxSide / Math.max(im.naturalWidth, im.naturalHeight));
          if (k === 1 && file.size < 3e6) return resolve(url);
          const c = ImageUtils.hqScale(im, im.naturalWidth * k, im.naturalHeight * k);
          resolve(/png|webp|gif/.test(file.type) ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.9));
        };
        im.onerror = () => reject(new Error('That image could not be read. Use a JPG or PNG.'));
        im.src = url;
      };
      fr.readAsDataURL(file);
    });
  }
  function openPicker(mode, initialTab) {
    return new Promise((resolve) => {
      const root = modal(mode === 'base' ? 'Create or choose what to edit' : 'Insert image or Event QR');
      let done = false, tab = initialTab || (mode === 'base' ? 'sru' : 'library'), cat = 'all', qStr = '', assets = null, tpl = null, evList = null, selectedEvIdx = 0;
      const finish = (v) => { if (done) return; done = true; resolve(v); root.close(); };
      root._onClose = () => { if (!done) { done = true; resolve(null); } };
      const tabs = [
        ...(mode === 'base' ? [['sru', 'SRU Templates']] : [['qr', 'Event QR']]),
        ['library', 'Library'], ['templates', 'Brand Slides'], ['upload', 'Upload'],
        ...(mode === 'base' ? [['blank', 'Blank canvas']] : [])
      ];
      const paintTabs = () => { root.tabs.innerHTML = tabs.map(([id, t]) => `<button class="chip" type="button" role="tab" data-tab="${id}" aria-pressed="${tab === id}">${t}</button>`).join('') + (tab === 'library' || tab === 'templates' ? `<input type="search" id="pkSearch" value="${esc(qStr)}" placeholder="Search…" aria-label="Search assets or templates" style="margin-left:auto;min-width:160px;max-width:240px;padding:6px 10px;border:2px solid var(--ink);border-radius:999px;font-size:.82rem">` : ''); const sEl = $('#pkSearch', root); if (sEl) sEl.oninput = () => { qStr = sEl.value; paint(); }; };
      async function paint() {
        const hadFocus = document.activeElement && document.activeElement.id === 'pkSearch';
        const caretPos = hadFocus ? document.activeElement.selectionStart : null;
        paintTabs();
        if (hadFocus) { const sEl = $('#pkSearch', root); if (sEl) { sEl.focus(); if (caretPos != null) sEl.setSelectionRange(caretPos, caretPos); } }
        const b = root.body;
        const ql = qStr.trim().toLowerCase();
        try {
          if (tab === 'sru') {
            evList = evList || (await window.GDGBrandPortal?.getEvents?.().catch(() => [])) || [];
            const sruTpls = window.GDGEditorTemplates?.list || [];
            b.innerHTML = `${evList.length ? `<div class="sru-ev-bar"><b>Auto-fill from Event:</b><select id="pkEvSel"><option value="-1">Default SRU placeholder</option>${evList.map((ev, i) => `<option value="${i}"${i === selectedEvIdx ? ' selected' : ''}>${esc(ev.title)}</option>`).join('')}</select></div>` : ''}
              <p class="muted" style="font-size:.85rem;margin-bottom:12px">Every text, pill, shape, photo mask, and QR code is a live editable layer — zero flat PNG backgrounds.</p>
              <div class="pk-grid">${sruTpls.map((tp) => `<button class="pk-item" type="button" data-sru-tpl="${esc(tp.id)}"><div class="tpl-card-swatch" style="background:${esc(tp.accent)}">${esc(tp.name)}</div><div class="cap"><b>${esc(tp.name)}</b><br><span class="muted">${esc(tp.tag)}</span></div></button>`).join('')}</div>`;
            const sel = $('#pkEvSel', root);
            if (sel) sel.onchange = () => { selectedEvIdx = parseInt(sel.value, 10); };
          } else if (tab === 'qr') {
            evList = evList || (await window.GDGBrandPortal?.getEvents?.().catch(() => [])) || [];
            b.innerHTML = `<div class="drop" style="text-align:left">
              <h3 style="margin:0 0 8px">Insert crisp QR Code</h3>
              ${evList.length ? `<div class="fld" style="margin-bottom:10px"><label for="qrEv">From Mission Control Event</label><select id="qrEv" style="width:100%;padding:8px;border:2px solid var(--ink);border-radius:8px">${evList.map((ev) => `<option value="https://gdgsru.pages.dev/events/register/?slug=${encodeURIComponent(ev.slug)}">${esc(ev.title)}</option>`).join('')}</select></div>` : ''}
              <div class="fld" style="margin-bottom:12px"><label for="qrCustom">Or any custom URL</label><input id="qrCustom" type="url" placeholder="https://gdgsru.pages.dev/..." style="width:100%;padding:8px;border:2px solid var(--ink);border-radius:8px"></div>
              <button class="btn btn-primary" type="button" data-make-qr>Insert QR Code Layer</button>
            </div>`;
          } else if (tab === 'library') {
            assets = assets || await GDG.assets();
            const items = assets.items.filter((i) => i.kind === 'image' && (cat === 'all' || i.category === cat) && (!ql || [i.label, i.fileName, i.category, ...(Array.isArray(i.tags) ? i.tags : [])].join(' ').toLowerCase().includes(ql)));
            b.innerHTML = `<div class="pk-chips"><button class="chip" type="button" data-cat="all" aria-pressed="${cat === 'all'}">All</button>${assets.categories.filter((c) => c.id !== 'documents').map((c) => `<button class="chip" type="button" data-cat="${c.id}" aria-pressed="${cat === c.id}">${esc(c.title)}</button>`).join('')}</div>
              <div class="pk-grid">${items.map((i) => `<button class="pk-item" type="button" data-asset="${esc(i.id)}"><div class="im"><img src="${esc(i.file)}" alt="" loading="lazy"></div><div class="cap">${esc(i.label)}</div></button>`).join('') || '<p class="muted">No matching assets.</p>'}</div>`;
          } else if (tab === 'templates') {
            tpl = tpl || await GDG.templates();
            b.innerHTML = tpl.sections.map((s) => s.groups.map((g) => {
              const matched = g.items.filter((it) => !ql || [s.title, g.title, it.label, it.edit].join(' ').toLowerCase().includes(ql));
              if (!matched.length) return '';
              return `<div class="pk-h">${esc(s.title)}: ${esc(g.title)}</div><div class="pk-grid">${matched.map((it) => `<button class="pk-item" type="button" data-tpl="${esc(it.edit)}" data-label="${esc(it.label)}"><div class="im"><img src="${esc(it.url)}" alt="" loading="lazy"></div><div class="cap">${esc(it.label)}</div></button>`).join('')}</div>`;
            }).join('')).join('') || '<p class="muted">No matching templates.</p>';
          } else if (tab === 'upload') {
            b.innerHTML = '<div class="drop"><p style="margin-bottom:12px"><strong>Use your own image</strong><br><span class="muted">PNG, JPG, WebP, GIF or SVG. It stays in your browser.</span></p><button class="btn btn-primary" type="button" data-upload>Choose a file</button></div>';
          } else {
            b.innerHTML = `<div class="pk-grid">${PRESETS.map(([n, w, h], i) => `<button class="pk-item" type="button" data-preset="${i}"><div class="cap"><strong>${esc(n)}</strong><br>${w} × ${h}</div></button>`).join('')}</div>
              <div class="pk-h">Custom size</div><div class="row" style="max-width:380px"><input id="bw" type="number" min="16" max="8000" value="1200" aria-label="Width"><span>×</span><input id="bh" type="number" min="16" max="8000" value="630" aria-label="Height"><button class="btn btn-primary btn-sm" type="button" data-custom>Create</button></div>`;
          }
        } catch (e) { b.innerHTML = '<p class="muted">Could not load this list. Check your Brand Portal access and connection.</p>'; }
      }
      root.addEventListener('click', async (e) => {
        const t = e.target.closest('button'); if (!t) return;
        if (t.dataset.tab) { tab = t.dataset.tab; paint(); }
        else if (t.dataset.cat) { cat = t.dataset.cat; paint(); }
        else if (t.dataset.sruTpl) {
          const tp = (window.GDGEditorTemplates?.list || []).find((x) => x.id === t.dataset.sruTpl);
          if (!tp) return;
          const ev = (selectedEvIdx >= 0 && evList) ? evList[selectedEvIdx] : null;
          const built = await tp.build(ev);
          finish({ sruDesign: built });
        }
        else if (t.hasAttribute('data-make-qr')) {
          const custom = ($('#qrCustom', root)?.value || '').trim();
          const url = custom || $('#qrEv', root)?.value || 'https://gdgsru.pages.dev';
          const qrUrl = await window.GDGEditorTemplates?.makeQrDataUrl?.(url);
          if (!qrUrl) { GDG.toast('QR generator unavailable.'); return; }
          finish({ src: qrUrl, label: 'Event QR Code', key: null });
        }
        else if (t.dataset.asset) { const i = assets.items.find((x) => x.id === t.dataset.asset); finish({ src: i.file, storagePath: i.storagePath || null, label: i.label, key: 'asset:' + i.id, svg: i.ext === 'svg' }); }
        else if (t.dataset.tpl) { const sp = 'media/templates-hires/' + t.dataset.tpl; const signed = await window.GDGBrandPortal.signUrl(sp); finish({ src: signed, storagePath: sp, label: t.dataset.label, key: 'tpl:' + t.dataset.tpl }); }
        else if (t.dataset.preset) { const [n, w, h] = PRESETS[+t.dataset.preset]; finish({ blank: { w, h, label: n } }); }
        else if (t.hasAttribute('data-custom')) { const w = clamp(parseInt($('#bw', root).value, 10) || 0, 16, 8000), h = clamp(parseInt($('#bh', root).value, 10) || 0, 16, 8000); finish({ blank: { w, h, label: `Custom ${w}×${h}` } }); }
        else if (t.hasAttribute('data-upload')) $('#fileImage').click();
      });
      const fi = $('#fileImage');
      fi.onchange = async () => {
        const f = fi.files[0]; fi.value = ''; if (!f) return;
        try { finish({ src: await readFile(f, mode === 'image' ? 2400 : 4096), label: f.name.replace(/\.[^.]+$/, ''), key: null, svg: f.type === 'image/svg+xml' }); }
        catch (err) { GDG.toast(err.message); }
      };
      paint();
    });
  }
  async function startNew(initialTab) {
    const c = await openPicker('base', initialTab); if (!c) return;
    if (S.ready && S.dirty) await saveNow();
    try {
      if (c.sruDesign) { await loadDesign(c.sruDesign); history.replaceState(null, '', '/brand-portal/editor.html'); GDG.toast('Editable SRU template loaded!'); return; }
      await newFromChoice(c); history.replaceState(null, '', '/brand-portal/editor.html'); if (c.key) offerResume(c.key);
    }
    catch (e) { GDG.toast('That image could not be loaded.'); }
  }
  async function openMine() {
    const root = modal('My designs');
    root.body.innerHTML = '<p class="muted">Loading…</p>';
    let usage = '';
    try { const est = await navigator.storage.estimate(); usage = `Using ${(est.usage / 1048576).toFixed(0)} MB of browser storage on this device. `; } catch (e) { /* not supported */ }
    let list = [];
    try { list = (await DB.all()).sort((a, b) => b.updated - a.updated); } catch (e) { root.body.innerHTML = '<p class="muted">Saved designs are not available in this browser (private mode blocks them). Use Save project file instead.</p>'; return; }
    if (S.ready && S.dirty) { try { await saveNow(); list = (await DB.all()).sort((a, b) => b.updated - a.updated); } catch (e) { /* ignore */ } }
    const paint = () => { root.body.innerHTML = list.length ? list.map((d) => `<div class="mine"><img src="${esc(d.thumb || '')}" alt=""><div><strong>${esc(d.name)}</strong><br><span class="muted" style="font-size:.82rem">${d.w} × ${d.h} · ${d.bytes > 5e5 ? (d.bytes / 1048576).toFixed(1) + ' MB · ' : ''}${new Date(d.updated).toLocaleString()}</span></div><div class="row"><button class="btn btn-sm btn-primary" data-open="${esc(d.id)}" type="button">Open</button><button class="btn btn-sm" data-del="${esc(d.id)}" type="button">Delete</button></div></div>`).join('') : '<p class="muted">Nothing here yet. Designs you edit are saved automatically on this device.</p>'; };
    root.querySelector('.pk-head h2').insertAdjacentHTML('afterend', `<span class="muted" style="font-size:.8rem">${esc(usage)}</span>`);
    paint();
    root.addEventListener('click', async (e) => {
      const o = e.target.closest('[data-open]'), d = e.target.closest('[data-del]');
      if (o) { root.close(); try { const rec = await DB.get(o.dataset.open); await loadDesign(rec, rec.id); } catch (err) { GDG.toast('Could not open that design.'); } }
      if (d) { if (!confirm('Delete this saved design?')) return; await DB.del(d.dataset.del); list = list.filter((x) => x.id !== d.dataset.del); paint(); }
    });
  }
  async function offerResume(key) {
    try {
      const mine = (await DB.all()).filter((d) => d.baseKey === key && d.layerCount).sort((a, b) => b.updated - a.updated)[0];
      if (!mine) return;
      const bar = document.createElement('div'); bar.className = 'bar-note';
      bar.innerHTML = `<span>You have an earlier edit of this asset (${esc(new Date(mine.updated).toLocaleDateString())}).</span><button class="btn btn-sm btn-primary" type="button" data-go>Open it</button><button class="btn btn-sm" type="button" data-no>Dismiss</button>`;
      $('#stage').appendChild(bar);
      bar.addEventListener('click', async (e) => { if (e.target.closest('[data-go]')) { await loadDesign(await DB.get(mine.id), mine.id); } if (e.target.closest('button')) bar.remove(); });
    } catch (e) { /* storage unavailable */ }
  }

  // ---------- keyboard ----------
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('.pk') || document.querySelector('.lb')) return;
    const tag = (e.target.tagName || '').toLowerCase();
    const typing = ['input', 'textarea', 'select'].includes(tag);
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { if (typing) return; e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { if (typing) return; e.preventDefault(); redo(); return; }
    if (typing || !S.ready) return;
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); dupSel(); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSel(); return; }
    if (e.key === 'Escape') { if (picking) { picking = null; hint(''); cv.style.cursor = ''; } else if (S.tool !== 'select') setTool('select'); else select(null); return; }
    const l = selLayer();
    if (l && e.key.startsWith('Arrow')) {
      e.preventDefault(); const k = e.shiftKey ? 10 : 1;
      if (e.key === 'ArrowLeft') l.x -= k; if (e.key === 'ArrowRight') l.x += k; if (e.key === 'ArrowUp') l.y -= k; if (e.key === 'ArrowDown') l.y += k;
      syncGeom(); touch(); return;
    }
    const map = { v: 'select', e: 'replace', t: 'text', r: 'rect', o: 'ellipse', i: 'image' };
    if (!mod && map[e.key.toLowerCase()]) { e.preventDefault(); setTool(map[e.key.toLowerCase()]); }
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && S.ready && S.dirty) saveNow(); });
  window.addEventListener('beforeunload', (e) => { if (S.ready && S.dirty) { saveNow(); e.preventDefault(); e.returnValue = ''; } });

  // ---------- save directly to private Brand Library (Owners + brand_portal_manage) ----------
  const pubBtn = $('#btnPublishLib');
  function initPublishBtn() {
    if (!pubBtn) return;
    if (window.GDGBrandPortal?.user?.canManage) pubBtn.hidden = false;
  }
  pubBtn?.addEventListener('click', () => {
    if (!S.ready) { GDG.toast('Open or create a design first.'); return; }
    const root = modal('Save to Private Brand Library');
    const cats = [
      ['event-recaps', 'Event Recap Kits'], ['sru-lockups', 'SRU Co-branded Lockups'],
      ['partner-logos', 'Sponsor & Partner Logos'], ['web-banners', 'Website banners'],
      ['blog-images', 'Blog post images'], ['landing-headers', 'Landing page headers'],
      ['print-files', 'Print & Swag Files'], ['logos', 'Logos']
    ];
    root.body.innerHTML = `<form id="pubForm" style="display:grid;gap:12px">
      <div class="fld"><label for="pubCat">Category</label><select id="pubCat" style="width:100%;padding:8px;border:2px solid var(--ink);border-radius:8px">${cats.map(([id, t]) => `<option value="${id}">${esc(t)}</option>`).join('')}</select></div>
      <div class="fld"><label for="pubLabel">Display label</label><input id="pubLabel" type="text" value="${esc(S.name)}" required style="width:100%;padding:8px;border:2px solid var(--ink);border-radius:8px"></div>
      <div class="fld"><label for="pubTags">Tags (comma-separated)</label><input id="pubTags" type="text" placeholder="e.g. workshop, instagram, sru" style="width:100%;padding:8px;border:2px solid var(--ink);border-radius:8px"></div>
      <button type="submit" class="btn btn-primary" id="pubGo">Publish to Private Library</button>
    </form>`;
    $('#pubForm', root).onsubmit = async (e) => {
      e.preventDefault();
      const goBtn = $('#pubGo', root);
      goBtn.disabled = true; goBtn.textContent = 'Publishing…';
      try {
        await fontsReady;
        const fmt = $('#xFmt').value || 'png';
        const out = document.createElement('canvas'); out.width = S.w; out.height = S.h;
        const c = out.getContext('2d');
        if (fmt === 'jpeg') { c.fillStyle = '#ffffff'; c.fillRect(0, 0, S.w, S.h); }
        paint(c, 1, false);
        const blob = await new Promise((res) => out.toBlob(res, 'image/' + fmt, 0.92));
        if (!blob) throw new Error('Could not render image.');
        const cat = $('#pubCat', root).value;
        const labelVal = $('#pubLabel', root).value.trim() || S.name;
        const tags = $('#pubTags', root).value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
        const ext = fmt === 'jpeg' ? 'jpg' : fmt;
        const fileName = `${Date.now()}-${slug(labelVal)}.${ext}`;
        const rel = `${cat}/${fileName}`;
        const storagePath = `assets/brand/${rel}`;
        const sbClient = window.GDGBrandPortal.getClient();
        const { error: upErr } = await sbClient.storage.from('brand-portal-assets').upload(storagePath, blob, { upsert: false, contentType: 'image/' + fmt });
        if (upErr) throw upErr;
        try {
          const mUrl = await window.GDGBrandPortal.signUrl('manifests/brand-assets.json');
          if (!mUrl) throw new Error('Could not sign brand manifest URL. Aborting to protect existing library.');
          const mRes = await fetch(mUrl, { cache: 'no-store' });
          if (!mRes.ok) throw new Error(`Could not load current brand manifest (HTTP ${mRes.status}). Aborting to protect existing library.`);
          const manifest = await mRes.json();
          const items = [...(manifest.items || []), {
            id: `ed-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            category: cat, storagePath, path: rel, fileName, ext, bytes: blob.size,
            color: null, variant: null, role: null, size: `${S.w}x${S.h}`, scale: null, w: S.w, h: S.h,
            kind: 'image', label: labelVal, tags, uploaded_at: new Date().toISOString()
          }];
          const catMap = new Map((manifest.categories || []).map((x) => [x.id, { ...x, count: 0 }]));
          if (!catMap.has(cat)) catMap.set(cat, { id: cat, title: cats.find(([id]) => id === cat)?.[1] || cat, blurb: '', count: 0 });
          items.forEach((it) => { if (catMap.has(it.category)) catMap.get(it.category).count++; });
          const nextManifest = new Blob([JSON.stringify({ categories: [...catMap.values()].filter((x) => x.count > 0), items }, null, 2)], { type: 'application/json' });
          const { error: mErr } = await sbClient.storage.from('brand-portal-assets').upload('manifests/brand-assets.json', nextManifest, { upsert: true, contentType: 'application/json' });
          if (mErr) throw mErr;
        } catch (manifestErr) {
          await sbClient.storage.from('brand-portal-assets').remove([storagePath]).catch(() => {});
          throw manifestErr;
        }
        await window.GDGBrandPortal.logAction?.('publish_editor', storagePath);
        GDG.toast('Published to Private Brand Library!');
        root.close();
      } catch (err) {
        goBtn.disabled = false; goBtn.textContent = 'Publish to Private Library';
        GDG.toast('Publish failed: ' + (err?.message || 'error'));
      }
    };
  });

  // ---------- boot ----------
  async function boot() {
    try { await window.GDGBrandPortal?.ready; } catch (_) { return; }
    initPublishBtn();
    await fontsReady;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignore */ }   // ask the browser not to evict saved designs
    renderPanel(); renderLayers(); updateUndo();
    const q = new URLSearchParams(location.search);
    try {
      if (q.get('design')) { const d = await DB.get(q.get('design')); if (d) { await loadDesign(d, d.id); return; } GDG.toast('That saved design was not found on this device.'); }
      if (q.get('asset')) {
        const { items } = await GDG.assets(); const it = items.find((i) => i.id === q.get('asset') && i.kind === 'image');
        if (it) { await newFromChoice({ src: it.file, storagePath: it.storagePath || null, label: it.label, key: 'asset:' + it.id, svg: it.ext === 'svg' }); offerResume('asset:' + it.id); return; }
        GDG.toast('That asset was not found.');
      } else if (q.get('tpl')) {
        const path = q.get('tpl');
        if (/^[a-z0-9-]+\/[a-z0-9-]+\.(webp|gif)$/.test(path)) {
          const m = await GDG.templates(); const it = m.sections.flatMap((s) => s.groups).flatMap((g) => g.items).find((i) => i.edit === path);
          const sp = 'media/templates-hires/' + path;
          if (it) { const signed = await window.GDGBrandPortal.signUrl(sp); await newFromChoice({ src: signed, storagePath: sp, label: it.label, key: 'tpl:' + path }); offerResume('tpl:' + path); return; }
        }
        GDG.toast('That template was not found.');
      }
    } catch (e) { GDG.toast('Could not open that asset: ' + (e?.message || 'load error')); }
  }
  window.GDGEditor = { S, render, commit, undo, redo };  // handle for automated tests
  boot();
})();
